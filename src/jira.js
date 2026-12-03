// Jira / Confluence / Bitbucket (via Jira dev-status) data layer for ShipCheck.
//
// All calls use api.asApp().requestJira / requestConfluence and never throw:
// a failed source returns an empty list plus a note, so the panel always
// renders a score. Teamwork Graph data is layered on top in src/index.js.
//
// Pull requests: Forge has no Bitbucket REST scope usable here, so PRs come
// from Jira's dev-status API (/rest/dev-status/1.0/issue/detail), which
// surfaces Bitbucket (and GitHub/GitLab) PRs linked to an issue. If the
// dev-status endpoint is unavailable on a site, PRs degrade to [] with a note.
// Namespace import + explicit property reads (NOT `import api, { route }`).
// Same bundler-interop bug as @forge/resolver (see src/index.js): the Forge
// bundler (CLI 16) can bind a default import to the module namespace object
// instead of the exports, which makes `api.asApp()` / `route` throw at call
// time and surfaces as "Could not read <key> (0)" (status 0 = the request
// threw). require('@forge/api') is the API object itself, reachable as
// namespace.default, and `route` is a named export on the namespace — both
// are direct property reads, bundler-proof. Verified locally 3 Dec 2026.
import * as forgeApi from '@forge/api';
const api = forgeApi.default;
const route = forgeApi.route;
// assumeTrustedRoute is used ONLY in jiraGet below (see its comment).
const assumeTrustedRoute = forgeApi.assumeTrustedRoute;
import { computeReadiness } from './scoring.js';
import { recordSnapshot } from './history.js';
import { getProjectConfig } from './config.js';
import { parsePrSignalsFromRemoteLinks } from './prs.js';
import { fetchGithubPr, getGithubPat } from './github.js';
import { issueUrl } from './urls.js';
import { assigneeLoadFromGraph, workItemContextFromGraph, workItemAri } from './twg.js';

const log = (event, data) => console.log(JSON.stringify({ shipcheck: event, ...data }));

async function jiraGet(path) {
  try {
    // DO NOT use route`${path}` here. `route` is a template tag that treats
    // each interpolation as ONE path segment: passing a whole pre-built path
    // (with / and ? in it) as a single interpolation throws "Disallowing
    // path manipulation attempt" — which is why every live Jira read failed
    // with "Could not read <key> (0)" (verified locally 3 Dec 2026).
    // assumeTrustedRoute is safe here because every caller already
    // encodeURIComponent()s its dynamic parts (issue key, JQL, fields) or
    // passes server-generated IDs (issueId, pageId).
    const res = await api.asApp().requestJira(assumeTrustedRoute(path));
    if (!res.ok) return { ok: false, status: res.status, json: null };
    return { ok: true, status: res.status, json: await res.json() };
  } catch (e) {
    return { ok: false, status: 0, json: null, error: String(e?.message || e) };
  }
}

async function jqlSearch(jql, fields, maxResults = 50) {
  const path = `/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&fields=${encodeURIComponent(fields)}&maxResults=${maxResults}`;
  const r = await jiraGet(path);
  if (!r.ok) return { ok: false, issues: [], error: `JQL failed (${r.status})` };
  return { ok: true, issues: Array.isArray(r.json?.issues) ? r.json.issues : [], total: r.json?.total ?? 0 };
}

const ISSUE_FIELDS = 'summary,status,assignee,reporter,duedate,updated,issuetype,labels,priority,issuelinks';

function toChild(i) {
  const f = i.fields || {};
  return {
    key: i.key,
    summary: f.summary || '',
    status: { name: f.status?.name || '', statusCategory: f.status?.statusCategory || null },
    issuetype: f.issuetype?.name || '',
    assignee: f.assignee ? { accountId: f.assignee.accountId, displayName: f.assignee.displayName } : null,
    labels: Array.isArray(f.labels) ? f.labels : [],
    updated: f.updated || null,
    url: null,
  };
}

function toBlocker(link, siteUrl) {
  const o = link.outwardIssue || link.inwardIssue || {};
  const f = o.fields || {};
  return {
    key: o.key,
    summary: f.summary || '',
    status: { name: f.status?.name || '' },
    priority: f.priority?.name || null,
    // Deep link into the blocker. Null when the site URL was not supplied
    // (Rovo/MCP calls) — the finding still names the key + next action.
    url: issueUrl(siteUrl, o.key),
  };
}

async function fetchIssue(key) {
  const r = await jiraGet(`/rest/api/3/issue/${encodeURIComponent(key)}?fields=${ISSUE_FIELDS}`);
  if (!r.ok) {
    // Surface the underlying exception (status 0 = the request threw, e.g. a
    // broken import or missing permission) so a live failure is diagnosable
    // from the tool output instead of hiding behind a bare status code.
    const why = r.error ? `: ${String(r.error).slice(0, 200)}` : '';
    return { ok: false, error: r.status === 404 ? `${key} does not exist or you cannot see it.` : `Could not read ${key} (${r.status})${why}.` };
  }
  return { ok: true, issue: r.json };
}

async function fetchChildren(key, notes) {
  // `parent = KEY` covers epic children in Jira Cloud; fall back to Epic Link.
  let r = await jqlSearch(`parent = ${key} ORDER BY updated DESC`, ISSUE_FIELDS, 50);
  if (!r.ok || r.issues.length === 0) {
    const fallback = await jqlSearch(`"Epic Link" = ${key} ORDER BY updated DESC`, ISSUE_FIELDS, 50);
    if (fallback.ok && fallback.issues.length > 0) r = fallback;
  }
  if (!r.ok) {
    notes.push(`Child issues could not be read: ${r.error}`);
    return [];
  }
  return r.issues.map(toChild);
}

async function fetchBlockers(issue, notes, siteUrl) {
  const links = Array.isArray(issue.fields?.issuelinks) ? issue.fields.issuelinks : [];
  // "X blocks this" is stored as inward "is blocked by"; an outward "blocks"
  // link means THIS issue blocks the other one, so it is not our blocker.
  return links
    .filter((l) => l.type?.inward === 'is blocked by' && l.inwardIssue)
    .map((l) => toBlocker(l, siteUrl));
}

async function fetchPullRequests(issueId, issueKey, notes) {
  // dev-status 401 asApp/asUser (verified 3 Des 2026, panel + MCP alike,
  // and STILL 401 after the GitHub org was connected 4 Des 2026): the
  // endpoint /rest/dev-status/1.0/issue/detail is NOT an OAuth-2.0
  // operation for Forge — the product-REST reference says "Only
  // /rest/api/3 paths are supported" and "Calling an unsupported operation
  // with asUser() returns a 401 error" (same 401 "scope does not match" in
  // the Atlassian Community). No Forge scope covers dev-status, so the
  // endpoint rejects Forge tokens whatever the sync state. Both attempts
  // below are kept (they are the correct path if the platform ever opens
  // the endpoint), and the live PR read happens in layer D instead.
  // The caller must know the difference between "no PRs" and "could not
  // read PRs", so this returns { list, failed }.
  const attempts = [
    { who: 'user', request: () => api.asUser().requestJira(route`/rest/dev-status/1.0/issue/detail?issueId=${issueId}`) },
    { who: 'app', request: () => api.asApp().requestJira(route`/rest/dev-status/1.0/issue/detail?issueId=${issueId}`) },
  ];
  const statuses = [];
  for (const { who, request } of attempts) {
    try {
      const res = await request();
      if (!res.ok) {
        statuses.push(`${who} ${res.status}`);
        continue;
      }
      const json = await res.json();
      const detail = Array.isArray(json?.detail) ? json.detail[0] : null;
      const prs = Array.isArray(detail?.pullRequests) ? detail.pullRequests : [];
      return {
        failed: false,
        list: prs.map((pr) => ({
          id: pr.id || pr.url || pr.name || 'pr',
          title: pr.name || pr.title || 'Pull request',
          state: String(pr.status || 'OPEN').toUpperCase(),
          approved: pr.reviewers?.some((rv) => rv.approved) || pr.approved === true,
          checksFailed: pr.overallState === 'FAILED' || pr.status === 'FAILED',
          url: pr.url || null,
          source: 'dev-status',
        })),
      };
    } catch (e) {
      statuses.push(`${who} threw: ${String(e?.message || e).slice(0, 60)}`);
    }
  }
  // G2 layer C (fix round 4): dev-status failed — fall back to the issue's
  // remote links. A parsed link proves a PR exists and is linked; its
  // review state is UNKNOWN (see src/prs.js) and the engine never deducts
  // for it. Needs only read:jira-work, which the app already has.
  let remoteSignals = [];
  try {
    const res = await api.asApp().requestJira(route`/rest/api/3/issue/${encodeURIComponent(issueKey)}/remotelink`);
    if (res.ok) remoteSignals = parsePrSignalsFromRemoteLinks(await res.json());
  } catch {
    // Remote links unreadable too — the note below still explains the state.
  }
  // G2 layer D (fix round 6): enrich the remote-link PRs with their LIVE
  // state from the GitHub API (see src/github.js). A PR read live becomes
  // a JUDGED PR (source 'github-api'): the engine deducts for it exactly
  // like a dev-status PR. A PR that cannot be read stays a remote-link
  // UNKNOWN signal — never guessed. `failed` is true only when NO PR
  // state could be read at all; unknown-but-linked PRs are still counted
  // via prsFromRemoteLinks.
  const pat = await getGithubPat();
  const judged = [];
  const stillUnknown = [];
  let githubReason = null;
  for (const signal of remoteSignals) {
    const r = await fetchGithubPr(signal.url, pat);
    if (r.ok) judged.push(r.pr);
    else {
      stillUnknown.push(signal);
      if (!githubReason) githubReason = r.reason;
    }
  }
  if (judged.length > 0) {
    notes.push(
      `Jira dev-status does not accept Forge tokens (dev-status ${statuses.join(', ') || 'unreachable'} — platform limitation, see Known limits). ` +
        `${judged.length} PR(s) read live from the GitHub API instead.` +
        (stillUnknown.length > 0 ? ` ${stillUnknown.length} PR link(s) still unread — review status unknown.` : ''),
    );
    return { failed: false, list: [...judged, ...stillUnknown] };
  }
  notes.push(
    `Pull requests could not be read (dev-status ${statuses.join(', ') || 'unreachable'} — the endpoint rejects Forge tokens; see Known limits).` +
      (remoteSignals.length > 0
        ? ` ${remoteSignals.length} PR link(s) found on the issue — review status unknown${githubReason ? ` (GitHub API: ${githubReason})` : ''}.`
        : ' No PR links on the issue.'),
  );
  return { failed: true, list: remoteSignals };
}

// Resolve a numeric Jira issue id (as carried by issuelink event payloads,
// which have NO key) to its key. Returns null when unreadable.
export async function resolveIssueKey(issueId) {
  const r = await jiraGet(`/rest/api/3/issue/${encodeURIComponent(issueId)}?fields=key`);
  if (!r.ok) return null;
  const key = r.json?.key;
  return typeof key === 'string' && key.trim() ? key.trim().toUpperCase() : null;
}

function confluencePageIdFromUrl(url) {
  if (!url) return null;
  const m = String(url).match(/\/pages\/(\d+)(?:\/|$)/);
  return m ? m[1] : null;
}

async function fetchLinkedPages(issue, notes) {
  const links = Array.isArray(issue.fields?.issuelinks) ? issue.fields.issuelinks : [];
  const pages = [];
  // Remote links (Confluence pages linked from the issue) via the remotelink API.
  try {
    const res = await api.asApp().requestJira(route`/rest/api/3/issue/${encodeURIComponent(issue.key)}/remotelink`);
    if (res.ok) {
      const remote = await res.json();
      for (const rl of Array.isArray(remote) ? remote : []) {
        const url = rl.object?.url || '';
        if (!/atlassian\.net\/wiki|confluence/i.test(url)) continue;
        const pageId = confluencePageIdFromUrl(url);
        let lastUpdated = null;
        if (pageId) {
          try {
            const cr = await api.asApp().requestConfluence(route`/wiki/rest/api/content/${pageId}?expand=version`);
            if (cr.ok) {
              const cj = await cr.json();
              lastUpdated = cj.version?.when || null;
            }
          } catch {
            // Freshness unknown — the link itself still counts.
          }
        }
        pages.push({ id: pageId || url, title: rl.object?.title || 'Confluence page', url, lastUpdated });
      }
    }
  } catch (e) {
    notes.push(`Linked Confluence pages could not be read: ${String(e?.message || e).slice(0, 120)}`);
  }
  // Deduplicate by URL.
  const seen = new Set();
  return pages.filter((p) => {
    if (seen.has(p.url)) return false;
    seen.add(p.url);
    return true;
  });
}

async function assigneeLoadFallback(assignees, notes) {
  // JQL fallback when Teamwork Graph gives nothing: count open items per assignee.
  const load = [];
  for (const a of assignees) {
    if (!a.accountId) continue;
    const r = await jqlSearch(`assignee = ${a.accountId} AND statusCategory != Done`, 'summary', 0);
    if (!r.ok) {
      notes.push(`Open-item count for ${a.displayName || a.accountId} could not be read.`);
      continue;
    }
    load.push({ accountId: a.accountId, displayName: a.displayName || a.accountId, openCount: r.total || 0 });
  }
  return load;
}

/**
 * Collects everything computeReadiness needs for one issue key.
 * Answers { ok, error?, issueKey, issue, readiness, source, goals }.
 * `source` says which backends contributed: 'twg+jira' or 'jira-only'.
 * `context` carries cloudId + accountId when called from a Rovo action.
 */
export async function collectReadiness(issueKey, context = {}) {
  const t0 = Date.now();
  const notes = [];
  const key = String(issueKey || '').trim().toUpperCase();
  if (!key) return { ok: false, error: 'Which work item? Give me a key such as SHIP-12.' };

  const fetched = await fetchIssue(key);
  if (!fetched.ok) return { ok: false, error: fetched.error };
  const issueJson = fetched.issue;
  const f = issueJson.fields || {};

  // Per-project scoring config (G4): weights + band thresholds from KVS.
  // Falls back to defaults when unset or when KVS is unavailable (storage:app
  // scope not yet consented — see src/config.js). Never breaks scoring.
  const projectKey = String(f.project?.key || key.split('-')[0] || '').trim().toUpperCase();
  const projectConfig = await getProjectConfig(projectKey);

  const [children, prResult, pages] = await Promise.all([
    fetchChildren(key, notes),
    fetchPullRequests(issueJson.id, key, notes),
    fetchLinkedPages(issueJson, notes),
  ]);
  const pullRequests = prResult.list;
  const blockers = await fetchBlockers(issueJson, notes, context.siteUrl || null);

  // Assignees: the epic's children assignees + the epic assignee.
  const assigneeMap = new Map();
  const addAssignee = (a) => {
    if (a?.accountId && !assigneeMap.has(a.accountId)) assigneeMap.set(a.accountId, a);
  };
  addAssignee(f.assignee);
  for (const c of children) addAssignee(c.assignee);
  const assignees = [...assigneeMap.values()];

  // Teamwork Graph first (people / workload / comments / goals), JQL fallback.
  let twgOk = false;
  let assigneeLoad = [];
  let comments = [];
  let goals = [];
  if (context.cloudId && assignees.length > 0) {
    const fromGraph = await assigneeLoadFromGraph(assignees, notes);
    assigneeLoad = fromGraph.load;
    twgOk = fromGraph.load.length > 0;
  }
  if (context.cloudId) {
    const ctx = await workItemContextFromGraph(workItemAri(context.cloudId, issueJson.id), notes);
    comments = ctx.comments;
    goals = ctx.goals;
    twgOk = twgOk || ctx.twgOk;
  }
  if (assigneeLoad.length === 0 && assignees.length > 0) {
    assigneeLoad = await assigneeLoadFallback(assignees, notes);
  }

  const input = {
    issue: {
      key,
      summary: f.summary || '',
      status: { name: f.status?.name || '', statusCategory: f.status?.statusCategory || null },
      duedate: f.duedate || null,
      updated: f.updated || null,
    },
    children,
    blockers,
    pullRequests,
    // True when the dev-status read failed: 0 open PRs then means
    // "unknown", not "none" — the panel shows "PRs unavailable" instead.
    prsUnknown: prResult.failed === true,
    pages,
    assigneeLoad,
    comments,
    notes,
  };
  const readiness = computeReadiness(input, projectConfig.weights, projectConfig.bands);
  // Best-effort score history (KVS). Never throws; a KVS failure must not
  // break the score, so recordSnapshot swallows its own errors.
  await recordSnapshot(key, readiness);
  log('readiness-computed', {
    ms: Date.now() - t0,
    key,
    score: readiness.score,
    band: readiness.band,
    source: twgOk ? 'twg+jira' : 'jira-only',
    children: children.length,
    blockers: blockers.length,
    prs: pullRequests.length,
    pages: pages.length,
    configCustomized: projectConfig.customized === true,
  });
  return {
    ok: true,
    issueKey: key,
    issue: { key, summary: f.summary || '', status: f.status?.name || '' },
    readiness,
    // The normalised engine input, so callers (what-if action) can re-run
    // the same deterministic engine on assumed changes without re-fetching.
    input,
    source: twgOk ? 'twg+jira' : 'jira-only',
    goals,
    // The project scoring config actually applied (weights + bands). The
    // panel uses it for the what-if preview so the preview matches the
    // server score; the dashboard uses it for the settings form.
    config: {
      projectKey,
      weights: projectConfig.weights,
      bands: projectConfig.bands,
      customized: projectConfig.customized === true,
    },
  };
}

/** Scores every epic in a project (max 10, for the project dashboard). */
export async function collectProjectReadiness(projectKey, context = {}) {
  const key = String(projectKey || '').trim().toUpperCase();
  const r = await jqlSearch(`project = ${key} AND issuetype = Epic ORDER BY updated DESC`, 'summary,status', 10);
  if (!r.ok) return { ok: false, error: `Could not list epics in ${key}: ${r.error}` };
  const rows = [];
  for (const epic of r.issues) {
    const one = await collectReadiness(epic.key, context);
    rows.push(
      one.ok
        ? { key: epic.key, summary: epic.fields?.summary || '', score: one.readiness.score, band: one.readiness.band, openBlockers: one.readiness.counts.openBlockers, openChildren: one.readiness.counts.openChildren }
        : { key: epic.key, summary: epic.fields?.summary || '', score: null, band: 'Unknown', error: one.error },
    );
  }
  rows.sort((a, b) => (a.score ?? -1) - (b.score ?? -1));
  return { ok: true, projectKey: key, epics: rows };
}
