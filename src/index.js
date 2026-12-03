// ShipCheck Forge entry point: Custom UI resolvers only.
//
// Resolvers (Custom UI, via @forge/resolver):
//   getReadiness        — full score + checklist for one issue key
//   getProjectReadiness — scores for every epic in a project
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
});
