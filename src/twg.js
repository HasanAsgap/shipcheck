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
  assignedWork: `query OP($userId: ID!, $first: Int, $after: String) {
    atlassianUserAssignedJiraWorkItems(userId: $userId, first: $first, after: $after) {
      edges { node { ... on JiraWorkItem { key } } }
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

// Teams each assignee belongs to, from the graph (fix round 14, P1-8 —
// ReleaseReady parity: "who holds the open work"). Display only — never
// a scoring input. The queryFn is injectable so unit tests can stub it
// (the live path is twgAll, over the existing Q.userTeams query). The
// team's name is read defensively (displayName first — that is what
// Q.userTeams selects — then name, then a wrapped node.team), because
// the connection variant may differ. A failed read means the person
// shows without teams (never an error): the panel renders names +
// open counts either way.
// Fix round 21: the result is { teamsByAccount, failedAccountIds } —
// the caller must be able to tell "the graph read OK and this person
// is in no team" apart from "the graph could not be read for this
// person", because the panel used to print "team unknown" for both,
// which is wrong for the first case (proven live 5 Dec 2026: the MCP
// probe read Hasan's teams fine and found none).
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
  return { teamsByAccount, failedAccountIds: failures };
}
// Open work in THIS release, per assignee, from the graph (fix round 12,
// P1-8 — ReleaseReady parity: "who has open work in this release + tim
// mereka"). Display only — never a scoring input. The caller passes the
// release's OPEN child keys as Jira REST knows them; the graph only
// attributes those keys to people, it never decides open/closed itself
// (fix round 18: the graph counts by status NAME while JQL counts by
// statusCategory, so letting the graph judge open-ness would re-open the
// 89/94 split). The queryFn is injectable so unit tests can stub it
// (the live path is twgAll, over the existing Q.assignedWork query,
// `atlassianUserAssignedJiraWorkItems` — curated, needs only the
// read:graph:issue:jira + read:graph:user:atlassian scopes the app
// already has; `key` is a documented JiraWorkItem field in Atlassian's
// object reference). A truncated page (complete: false) counts as a
// failure for that person: a partial list presented as complete would
// hide release work. The result is { openReleaseKeysByAccount,
// failedAccountIds, error } — error is the first failure's message (the
// caller surfaces it, e.g. the clean-site "User is not permitted to
// query this organization"), null when every read succeeded.
export async function openReleaseWorkFromGraph(accountIds, openReleaseKeys, notes, queryFn = twgAll) {
  const wanted = new Set(
    (Array.isArray(openReleaseKeys) ? openReleaseKeys : [])
      .map((k) => String(k || '').trim().toUpperCase())
      .filter(Boolean),
  );
  const openReleaseKeysByAccount = new Map();
  const failures = [];
  let firstError = null;
  for (const accountId of accountIds) {
    if (!accountId) continue;
    const r = await queryFn('assignedWork', Q.assignedWork, { userId: userAri(accountId) }, 'atlassianUserAssignedJiraWorkItems', 4);
    if (!r.ok || !r.complete) {
      failures.push(accountId);
      if (!firstError) firstError = r.error || 'incomplete-read';
      continue;
    }
    const keys = [
      ...new Set(
        r.nodes
          .map((n) => (typeof n?.key === 'string' ? n.key.trim().toUpperCase() : null))
          .filter(Boolean)
          .filter((k) => wanted.has(k)),
      ),
    ];
    openReleaseKeysByAccount.set(accountId, keys);
  }
  if (failures.length > 0) {
    notes.push(
      `Teamwork Graph could not read assigned work for ${failures.length} ${failures.length > 1 ? 'people' : 'person'}${firstError ? ` (${firstError})` : ''} — their open work in this release is unknown, not empty.`,
    );
  }
  return { openReleaseKeysByAccount, failedAccountIds: failures, error: firstError };
}

export async function workItemContextFromGraph(issueAri, notes) {
  const [comments, goals] = await Promise.all([
    twgAll('workItemComments', Q.workItemComments, { id: issueAri, since: 'P90D' }, 'jiraWorkItemComments'),
    twgAll('workItemGoals', Q.workItemGoals, { id: issueAri }, 'jiraWorkItemGoals'),
  ]);
  if (!comments.ok) notes.push(`Teamwork Graph could not read comments: ${comments.error}`);
  if (!goals.ok) notes.push(`Teamwork Graph could not read linked goals: ${goals.error}`);
  return {
    // Fix round 19: keep the commenter's accountId (the query already selects
    // it via `... on AtlassianUser { accountId }`) so Reviewer Mode can suggest
    // real people from Teamwork Graph instead of only Jira assignees.
    comments: comments.nodes.map((c) => ({ createdAt: c.createdAt, authorName: c.author?.name || null, authorAccountId: c.author?.accountId || null })),
    goals: goals.nodes.map((g) => ({ name: g.name, url: g.url })),
    twgOk: comments.ok || goals.ok,
    // Fix ronde 12 (coverage map): the per-query outcome, so the map can
    // tell "comments read, goals refused" apart from "graph unreadable".
    // twgOk stays for back-compat; these fields are additive only.
    commentsOk: comments.ok,
    goalsOk: goals.ok,
    commentsError: comments.ok ? null : comments.error || 'unknown',
    goalsError: goals.ok ? null : goals.error || 'unknown',
  };
}
