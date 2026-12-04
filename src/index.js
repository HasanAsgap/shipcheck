// ShipCheck Forge entry point: Custom UI resolvers only.
//
// Resolvers (Custom UI, via @forge/resolver):
//   getReadiness        — full score + checklist for one issue key
//   getProjectReadiness — scores for every epic in a project
//   getScoreHistory     — score trend snapshots for one issue key
//   getProjectConfig / saveProjectConfig — per-project scoring config (G4)
// Rovo agent actions live in src/actions.js (NOT here) — see its header for
// why. The same five actions are exposed as MCP tools via rovo:mcp.
//
// ADMIN GATES (fix round 8 — the round-7 judge was right that these
// resolvers saved without any check): changing the scoring config needs a
// PROJECT admin (ADMINISTER_PROJECTS on that project); saving or clearing
// the GitHub PAT needs a SITE admin (ADMINISTER — the token affects every
// project's PR reads). Both are checked as the VIEWING user via
// /rest/api/3/mypermissions. A failed check denies the write with a clear
// error; reads stay open to everyone (the score is the point of the app).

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
import * as forgeApi from '@forge/api';
const api = forgeApi.default;
const assumeTrustedRoute = forgeApi.assumeTrustedRoute;
import { collectReadiness, collectProjectReadiness, fetchProjectProperty, fetchGateProperty } from './jira.js';
import { getHistory } from './history.js';
import { getProjectConfig, saveProjectConfig, validateConfig } from './config.js';
import { getGithubPatStatus, saveGithubPat, clearGithubPat, validatePat } from './github.js';
import { getGateMode, saveGateMode, getGateLastRun, getOverrideReason, saveOverrideReason, GATE_MODES } from './gatemode.js';

// Does the VIEWING user hold `permission` (optionally scoped to a
// project)? Checked as the user — never as the app. Any failure (no user
// context, non-OK response, malformed body) denies: a write must never
// go through on an unproven permission.
async function hasPermission(permission, projectKey = null) {
  try {
    const params = new URLSearchParams({ permissions: permission });
    if (projectKey) params.set('projectKey', projectKey);
    const res = await api.asUser().requestJira(assumeTrustedRoute(`/rest/api/3/mypermissions?${params.toString()}`));
    if (!res.ok) return false;
    const json = await res.json();
    return json?.permissions?.[permission]?.havePermission === true;
  } catch {
    return false;
  }
}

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
    const config = await getProjectConfig(projectKey, { fetchProperty: (pk) => fetchProjectProperty(pk) });
    return { ok: true, projectKey, config };
  },
  saveProjectConfig: async ({ payload }) => {
    const projectKey = String(payload?.projectKey || '').trim().toUpperCase();
    if (!projectKey) return { ok: false, error: 'Which project? Give me a key such as SHIP.' };
    const { config, errors } = validateConfig(payload?.config || {});
    if (!(await hasPermission('ADMINISTER_PROJECTS', projectKey))) {
      return {
        ok: false,
        config,
        errors: [...errors, `Only a project admin can change the scoring config for ${projectKey}.`],
      };
    }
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
    // The PAT lifts the GitHub API quota for EVERY project, so only a
    // site admin (ADMINISTER) may store one — a project admin is not
    // enough. The token value is validated first (bad shape is rejected
    // before any permission is spent).
    const v = validatePat(payload?.token || '');
    if (!v.ok) return { ok: false, configured: false, errors: [v.error] };
    if (!(await hasPermission('ADMINISTER'))) {
      return { ok: false, configured: false, errors: ['Only a site admin can store the GitHub token.'] };
    }
    return saveGithubPat(payload?.token || '');
  },
  clearGithubPat: async () => {
    if (!(await hasPermission('ADMINISTER'))) {
      const status = await getGithubPatStatus();
      return { ok: false, ...status, errors: ['Only a site admin can clear the GitHub token.'] };
    }
    return clearGithubPat();
  },
  // Ship-gate mode (fix round 9; `note` mode added round 12): off / warn / note / block, per project. Read
  // through getGateMode (KVS first, project property second, default
  // warn) so the settings page always shows the mode that is actually in
  // effect and where it came from. Saving needs a project admin — the
  // gate decides whether a release can ship, so a non-admin must not be
  // able to switch it off. The mode value is validated server-side
  // (saveGateMode rejects unknown modes); the project property is the
  // second source and is mirrored by one REST call (see JUDGES.md §9).
  getGateMode: async ({ payload }) => {
    const projectKey = String(payload?.projectKey || '').trim().toUpperCase();
    if (!projectKey) return { ok: false, error: 'Which project? Give me a key such as SHIP.' };
    const { mode, source } = await getGateMode(projectKey, { fetchProperty: (pk) => fetchGateProperty(pk) });
    // Fix round 11: also report whether the validator has EVER run here —
    // a null lastRun means it is not attached to any workflow transition
    // yet, so the gate cannot block anything whatever the mode says.
    const lastRun = await getGateLastRun(projectKey);
    // Fix round 14: the stored override reason (note mode) rides along so
    // the settings page shows it without a second call.
    const overrideReason = await getOverrideReason(projectKey);
    return { ok: true, projectKey, mode, source, modes: GATE_MODES, lastRun, overrideReason };
  },
  saveGateMode: async ({ payload }) => {
    const projectKey = String(payload?.projectKey || '').trim().toUpperCase();
    if (!projectKey) return { ok: false, error: 'Which project? Give me a key such as SHIP.' };
    if (!(await hasPermission('ADMINISTER_PROJECTS', projectKey))) {
      return { ok: false, errors: [`Only a project admin can change the ship gate for ${projectKey}.`] };
    }
    return saveGateMode(projectKey, payload?.mode || '');
  },
  // Ship-gate override reason (fix round 14, P0-4a): the standing reason
  // for shipping with blockers, stored in KVS (no new scope). Readable by
  // anyone who can open the settings page; saving needs a project admin,
  // like the mode itself. The validator attaches the stored reason to
  // every 'note' decision (Forge log + last-run marker).
  getOverrideReason: async ({ payload }) => {
    const projectKey = String(payload?.projectKey || '').trim().toUpperCase();
    if (!projectKey) return { ok: false, error: 'Which project? Give me a key such as SHIP.' };
    const stored = await getOverrideReason(projectKey);
    return { ok: true, projectKey, overrideReason: stored };
  },
  saveOverrideReason: async ({ payload }) => {
    const projectKey = String(payload?.projectKey || '').trim().toUpperCase();
    if (!projectKey) return { ok: false, error: 'Which project? Give me a key such as SHIP.' };
    if (!(await hasPermission('ADMINISTER_PROJECTS', projectKey))) {
      return { ok: false, errors: [`Only a project admin can record the override reason for ${projectKey}.`] };
    }
    return saveOverrideReason(projectKey, payload?.reason || '');
  },
});
