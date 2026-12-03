// Ship-gate mode storage (fix round 9).
//
// The gate mode (off / warn / block) lives in TWO places, by design:
//
//   1. Forge KVS `gate-mode:<PROJECT>` — written by the project settings
//      page (jira:projectSettingsPage) via the saveGateMode resolver.
//      No new scope is needed: the app already holds storage:app, and the
//      write is admin-gated server-side (ADMINISTER_PROJECTS, see
//      src/index.js). This is what makes the gate settable without curl.
//   2. The Jira project property `shipcheck-ship-gate` — written by a
//      project admin with one REST call (their own token; see
//      docs/JUDGES.md §9). This is the path a judge uses on a clean site,
//      and the only source readable from every install.
//
// READ ORDER (resolveGateMode): KVS first, then the property, then the
// default (warn). The settings page is the admin's deliberate current
// intent, so it wins; when no KVS value exists the property decides; when
// neither exists the gate warns. getGateMode reports the source so the
// settings page can show exactly which one is in effect — no mystery mode.
//
// The validator (src/validator.js) reads through getGateMode; the
// settings page writes through saveGateMode. Both are pure/testable over
// an injected store. Nothing here ever throws: a broken store falls back
// to the next source, and the validator fails open (see validator.js).

import { kvs } from '@forge/kvs';

export const GATE_PROPERTY_KEY = 'shipcheck-ship-gate';
export const GATE_MODES = ['off', 'warn', 'block'];
export const DEFAULT_GATE_MODE = 'warn';

export const gateModeKey = (projectKey) =>
  `gate-mode:${String(projectKey || '').trim().toUpperCase()}`;

// Pure: normalize any stored mode value to one of the three modes.
// Accepts the stored shape { mode: 'block' } or a bare string 'block'.
// Anything else — missing, malformed, unknown — falls back to 'warn'.
export function parseGateMode(raw) {
  const m = typeof raw === 'string' ? raw : raw?.mode;
  const mode = String(m || '').trim().toLowerCase();
  return GATE_MODES.includes(mode) ? mode : DEFAULT_GATE_MODE;
}

// Pure: the effective mode from the two sources. A KVS value (the settings
// page) wins over the project property; the property wins over the default.
export function resolveGateMode(kvsMode, propertyMode) {
  if (kvsMode != null) return parseGateMode(kvsMode);
  if (propertyMode != null) return parseGateMode(propertyMode);
  return DEFAULT_GATE_MODE;
}

// Read the effective mode for a project. Returns { mode, source } where
// source is 'kvs' | 'property' | 'defaults'. Never throws.
export async function getGateMode(projectKey, deps = {}) {
  const key = String(projectKey || '').trim().toUpperCase();
  const store = deps.store || kvs;
  const fetchProperty = typeof deps.fetchProperty === 'function' ? deps.fetchProperty : null;
  try {
    const stored = await store.get(gateModeKey(key));
    if (stored != null) return { mode: parseGateMode(stored), source: 'kvs' };
  } catch {
    // Fall through to the property.
  }
  if (fetchProperty) {
    try {
      const fromProperty = await fetchProperty(key);
      if (fromProperty != null) return { mode: parseGateMode(fromProperty), source: 'property' };
    } catch {
      // Fall through to defaults.
    }
  }
  return { mode: DEFAULT_GATE_MODE, source: 'defaults' };
}

// Validate + persist a mode from the settings page. Rejects unknown modes
// (never silently defaults a save). Returns { ok, mode, source,
// propertyBody, mirror } on success so the page can show the one-REST-call
// mirror for the project property. Never throws.
export async function saveGateMode(projectKey, mode, store = kvs) {
  const key = String(projectKey || '').trim().toUpperCase();
  const m = String(mode || '').trim().toLowerCase();
  if (!GATE_MODES.includes(m)) {
    return { ok: false, errors: [`Unknown gate mode ${JSON.stringify(mode)} — use off, warn, or block.`] };
  }
  try {
    await store.set(gateModeKey(key), { mode: m, updatedAt: Date.now() });
    return {
      ok: true,
      mode: m,
      source: 'kvs',
      propertyBody: { mode: m },
      mirror:
        `Saved for the validator on this install. The Jira project property is the second source: a project admin mirrors it once with PUT /rest/api/3/project/${key}/properties/${GATE_PROPERTY_KEY} and {"mode":"${m}"}. The settings value takes precedence over the property.`,
    };
  } catch (e) {
    return { ok: false, errors: [`Could not save: ${String(e?.message || e).slice(0, 120)}`] };
  }
}
