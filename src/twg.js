// Teamwork Graph (TWG) client for ShipCheck Forge backend functions.
//
// The Teamwork Graph API is in Preview (since 15 Oct 2026). Rules that shaped
// this file (Atlassian docs + verified community reports, Nov 2026):
// - Only *curated* GraphQL queries (typed root fields). Raw Cypher sent at
//   request time is refused for apps.
// - Every operation needs a name shaped `[company]_[operation]` (company >= 3
//   chars, operation >= 4). Without it the API answers HTTP 200 with a
//   DataFetchingException — checking res.ok alone is NOT enough.
// - Curated connections return at most 25 rows per page; page with `after`.
// - A rate-limited call can come back with zero rows. "Empty plus errors" is
//   treated as "could not read", never as "nothing there".
// - @forge/api exposes requestTeamworkGraph on asUser() only. Results are
//   permission-filtered for the person using the app.
// - Every call answers { ok, data, error, ms } and NEVER throws, so a TWG
//   outage degrades ShipCheck to Jira-REST-only scoring instead of crashing.
//
// Only curated fields verified in Atlassian's docs / reference tutorial are
// used here: atlassianUserAssignedJiraWorkItems, atlassianUserInTeams,
// atlassianTeamMembers, jiraWorkItemComments, jiraWorkItemGoals.
// Namespace import + explicit .default read (NOT `import api from '@forge/api'`).
// Same bundler-interop bug as @forge/resolver (see src/index.js): the Forge
// bundler (CLI 16) can bind a default import to the module namespace object
// instead of the exports, which makes `api.asUser()` throw at call time.
// require('@forge/api') is the API object itself, reachable as
// namespace.default — a direct property read, bundler-proof.
import * as forgeApi from '@forge/api';
const api = forgeApi.default;

const OP_PREFIX = 'shipcheck_';
export const PAGE_SIZE = 25;
const TRANSIENT = /RATE_LIMIT|THROTTL|429|502|503|504/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const userAri = (accountId) => `ari:cloud:identity::user/${accountId}`;
export const workItemAri = (cloudId, issueId) => `ari:cloud:jira:${cloudId}:issue/${issueId}`;

// One GraphQL call as the user, with up to 3 retries on transient errors.
export async function twg(opName, query, variables) {
  const operationName = `${OP_PREFIX}${opName}`;
  const text = query.replace('query OP', `query ${operationName}`);
  const t0 = Date.now();
  for (let attempt = 0; ; attempt++) {
    let status = 0;
    let json = null;
    try {
      const res = await api.asUser().requestTeamworkGraph(text, variables, operationName);
      status = res.status;
      json = await res.json().catch(() => null);
    } catch (e) {
      json = { errors: [{ message: String(e?.message || e) }] };
    }
    const errors = Array.isArray(json?.errors) ? json.errors : [];
    const firstError = errors[0]
      ? `${errors[0].extensions?.classification || errors[0].extensions?.errorType || 'error'}: ${String(errors[0].message).slice(0, 160)}`
      : status >= 400
        ? `http-${status}`
        : null;
    if (!firstError && json?.data) return { ok: true, data: json.data, ms: Date.now() - t0 };
    if (attempt < 3 && TRANSIENT.test(`${firstError} ${status}`)) {
      await sleep(Math.min(1200, 200 * 2 ** attempt) + Math.floor(Math.random() * 250));
      continue;
    }
    return { ok: false, error: firstError || 'no-data', data: json?.data || null, ms: Date.now() - t0 };
  }
}

// Reads a curated connection page by page. `field` is the root field name.
export async function twgAll(opName, query, variables, field, maxPages = 4) {
  const nodes = [];
  let after = null;
  for (let page = 0; page < maxPages; page++) {
    const r = await twg(opName, query, { ...variables, first: PAGE_SIZE, after });
    if (!r.ok) return { ok: nodes.length > 0, nodes, complete: false, error: r.error };
    const conn = r.data?.[field];
    if (!conn || !Array.isArray(conn.edges)) return { ok: false, nodes, complete: false, error: 'no-connection' };
    for (const e of conn.edges) if (e?.node) nodes.push(e.node);
    if (!conn.pageInfo?.hasNextPage || !conn.pageInfo?.endCursor) return { ok: true, nodes, complete: true };
    after = conn.pageInfo.endCursor;
  }
  return { ok: true, nodes, complete: false, error: 'stopped-after-max-pages' };
}

export const Q = {
  assignedWork: `query OP($userId: ID!, $first: Int, $after: String) {
    atlassianUserAssignedJiraWorkItems(userId: $userId, first: $first, after: $after) {
      edges { node { ... on JiraWorkItem { key summary webUrl status { name } } } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  userTeams: `query OP($userId: ID!, $first: Int, $after: String) {
    atlassianUserInTeams(userId: $userId, first: $first, after: $after) {
      edges { node { ... on AtlassianTeam { id displayName } } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  teamMembers: `query OP($teamAri: ID!, $first: Int, $after: String) {
    atlassianTeamMembers(teamAri: $teamAri, first: $first, after: $after) {
      edges { node { ... on AtlassianUser { accountId name } } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  workItemComments: `query OP($id: ID!, $since: String!, $first: Int, $after: String) {
    jiraWorkItemComments(id: $id, since: $since, first: $first, after: $after) {
      edges { node { ... on JiraWorkItemComment { createdAt author { name ... on AtlassianUser { accountId } } } } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  workItemGoals: `query OP($id: ID!, $first: Int, $after: String) {
    jiraWorkItemGoals(id: $id, first: $first, after: $after) {
      edges { node { ... on AtlassianGoal { name url } } }
      pageInfo { hasNextPage endCursor }
    }
  }`,
};

const DONE_RE = /^(done|closed|resolved)$/i;

// Open assigned-work counts per assignee, from the graph (permission-filtered).
// Returns { load: [{ accountId, displayName, openCount }], notes: [string] }.
// The queryFn is injectable so unit tests can stub it (the live path is
// twgAll, over the existing Q.assignedWork query).
//
// Fix round 17 — score stability: an INCOMPLETE read (the assignee has
// more assigned items than the page window returned, or a page came
// back rate-limited/empty) is NEVER scored. Its partial count is not
// evidence of anything — live 4 Dec 2026 the same epic read 89, then
// 94, exactly one assignee crossing the >8 overload line, because a
// truncated window undercounted their open items. An incomplete read
// leaves that assignee out of `load` (with a note); the caller fills
// the gap with the exact JQL count (src/jira.js), so the score uses
// complete counts only.
export async function assigneeLoadFromGraph(assignees, notes, queryFn = twgAll) {
  const load = [];
  for (const a of assignees) {
    if (!a.accountId) continue;
    const r = await queryFn('assignedWork', Q.assignedWork, { userId: userAri(a.accountId) }, 'atlassianUserAssignedJiraWorkItems', 2);
    if (!r.ok) {
      notes.push(`Teamwork Graph could not read assigned work for ${a.displayName || a.accountId}: ${r.error}`);
      continue;
    }
    if (!r.complete) {
      notes.push(
        `Assigned-work list for ${a.displayName || a.accountId} is incomplete (Teamwork Graph returned a partial page window) — open count left to the JQL fallback, never scored from a truncated list.`,
      );
      continue;
    }
    const openCount = r.nodes.filter((n) => n.status?.name && !DONE_RE.test(n.status.name)).length;
    load.push({ accountId: a.accountId, displayName: a.displayName || a.accountId, openCount });
  }
  return { load, notes };
}

// Teams each assignee belongs to, from the graph (fix round 14, P1-8 —
// ReleaseReady parity: "who holds the open work"). Display only — never
// a scoring input. The queryFn is injectable so unit tests can stub it
// (the live path is twgAll, over the existing Q.userTeams query). The
// team's name is read defensively (displayName first — that is what
// Q.userTeams selects — then name, then a wrapped node.team), because
// the connection variant may differ. A failed read means the person
// shows without teams (never an error): the panel renders names +
// open counts either way.
export async function assigneeTeamsFromGraph(accountIds, notes, queryFn = twgAll) {
  const teamsByAccount = new Map();
  const failures = [];
  for (const accountId of accountIds) {
    if (!accountId) continue;
    const r = await queryFn('userTeams', Q.userTeams, { userId: userAri(accountId) }, 'atlassianUserInTeams', 1);
    if (!r.ok) {
      failures.push(accountId);
      continue;
    }
    const names = r.nodes
      .map((n) => n?.displayName || n?.name || n?.team?.displayName || n?.team?.name || null)
      .filter(Boolean);
    teamsByAccount.set(accountId, [...new Set(names)]);
  }
  if (failures.length > 0) {
    notes.push(
      `Teamwork Graph could not read team membership for ${failures.length} ${failures.length > 1 ? 'people' : 'person'} — who-holds-what shows names without teams.`,
    );
  }
  return teamsByAccount;
}
export async function workItemContextFromGraph(issueAri, notes) {
  const [comments, goals] = await Promise.all([
    twgAll('workItemComments', Q.workItemComments, { id: issueAri, since: 'P90D' }, 'jiraWorkItemComments'),
    twgAll('workItemGoals', Q.workItemGoals, { id: issueAri }, 'jiraWorkItemGoals'),
  ]);
  if (!comments.ok) notes.push(`Teamwork Graph could not read comments: ${comments.error}`);
  if (!goals.ok) notes.push(`Teamwork Graph could not read linked goals: ${goals.error}`);
  return {
    comments: comments.nodes.map((c) => ({ createdAt: c.createdAt, authorName: c.author?.name || null })),
    goals: goals.nodes.map((g) => ({ name: g.name, url: g.url })),
    twgOk: comments.ok || goals.ok,
  };
}
