// ShipCheck Forge entry point: Custom UI resolvers only.
//
// Resolvers (Custom UI, via @forge/resolver):
//   getReadiness        — full score + checklist for one issue key
//   getProjectReadiness — scores for every epic in a project
//   getScoreHistory     — score trend snapshots for one issue key
//   getProjectConfig / saveProjectConfig — per-project scoring config (G4)
// Rovo agent actions live in src/actions.js (NOT here) — see its header for
// why. The same four actions are exposed as MCP tools via rovo:mcp.

// DO NOT use `import Resolver from '@forge/resolver'` + `new Resolver()`.
// The Forge bundler (CLI 16) binds that default import to the module
// namespace object instead of the class, so `new Resolver()` throws
// "TypeError: out_namespaceObject is not a constructor" at module load and
// every function in the bundle dies (Forge logs 3 Dec 2026, run 47090168414:
// failure at `const resolver = new Resolver();`, src/index.js:14:18).
// require('@forge/resolver') is { makeResolver, default: ResolverClass } —
// the class is ONLY reachable via .default.default under ESM interop.
// `makeResolver` is a NAMED export (a direct property of the module), so it
// resolves correctly under any bundler. Verified locally 3 Dec 2026:
// makeResolver({ greet }) returns a handler that answers
// { call: { functionKey, payload } } correctly.
import { makeResolver } from '@forge/resolver';
import { collectReadiness, collectProjectReadiness } from './jira.js';
import { getHistory } from './history.js';
import { getProjectConfig, saveProjectConfig } from './config.js';
import { getGithubPatStatus, saveGithubPat, clearGithubPat } from './github.js';

export const handler = makeResolver({
  getReadiness: async ({ payload }) => {
    const r = await collectReadiness(payload?.issueKey, payload?.context || {});
    return r;
  },
  getProjectReadiness: async ({ payload }) => {
    const r = await collectProjectReadiness(payload?.projectKey, payload?.context || {});
    return r;
  },
  getScoreHistory: async ({ payload }) => {
    const issueKey = String(payload?.issueKey || '').trim().toUpperCase();
    if (!issueKey) return { ok: false, error: 'Which work item? Give me a key such as SHIP-12.' };
    const history = await getHistory(issueKey);
    return { ok: true, issueKey, history };
  },
  // Per-project scoring config (G4, fix round 4). Values are validated +
  // clamped server-side; saving never throws. Requires the storage:app
  // scope (G1) — without it, reads return defaults and saves report ok:false.
  getProjectConfig: async ({ payload }) => {
    const projectKey = String(payload?.projectKey || '').trim().toUpperCase();
    if (!projectKey) return { ok: false, error: 'Which project? Give me a key such as SHIP.' };
    const config = await getProjectConfig(projectKey);
    return { ok: true, projectKey, config };
  },
  saveProjectConfig: async ({ payload }) => {
    const projectKey = String(payload?.projectKey || '').trim().toUpperCase();
    if (!projectKey) return { ok: false, error: 'Which project? Give me a key such as SHIP.' };
    return saveProjectConfig(projectKey, payload?.config || {});
  },
  // GitHub PR read (G2 layer D, fix round 6): the optional read-only PAT
  // that lifts the GitHub API from the 60/hour shared-IP quota to
  // 5,000/hour. The token value is NEVER returned to the client — only
  // whether one is stored. Saving validates the shape server-side.
  getGithubPatStatus: async () => {
    const status = await getGithubPatStatus();
    return { ok: true, ...status };
  },
  saveGithubPat: async ({ payload }) => {
    return saveGithubPat(payload?.token || '');
  },
  clearGithubPat: async () => {
    return clearGithubPat();
  },
});
