// Per-project scoring configuration (PolicyConfig) for ShipCheck.
//
// A project admin can tune the deduction weights and the band thresholds for
// their project; the defaults are the published WEIGHTS / bands in
// scoring.js.
//
// WHERE IT LIVES (fix round 8 — the Shipcast lesson): Forge KVS
// (@forge/kvs) is scoped PER INSTALL, and the MCP server runs in the
// Confluence install, whose storage is separate from the Jira install's.
// A config saved on the dashboard (Jira install) was therefore invisible
// to Rovo/MCP — the panel and the MCP tools could score the same epic
// with different weights. The single source of truth readable from EVERY
// install is a Jira PROJECT PROPERTY (read with read:jira-work, no write
// scope needed to read it), so the read order is now:
//   1. project property `shipcheck-config` (set by a project admin, once)
//   2. Forge KVS `project-config:<KEY>` (what the dashboard writes today)
//   3. defaults
// The dashboard still writes KVS by design (the app holds
// write:jira-work since round 15, but only for audit comments —
// config is never written to the property by the app) and returns the
// exact JSON +
// mirror instructions, so an admin can copy the weights to the property
// with one REST call (see docs/JUDGES.md §9). Until the property is set,
// panel + Rovo + MCP all read the same KVS value on the Jira install —
// and on a site where the weights were never customized (the demo site),
// all three read identical defaults, so there is no live divergence today.
//
// KVS is best-effort and NEVER breaks scoring: a missing, invalid or
// unreadable config falls back to defaults, and every stored value is
// validated + clamped on read AND on write. Invalid values are reported in
// `errors` instead of silently changing the score.
//
// DEPENDS ON G1 (fix round 4): KVS needs the `storage:app` scope in
// manifest.yml. Without it the KVS calls fail silently and every project
// scores with defaults — the panel says so (customized: false). The same
// scope also powers score history (src/history.js), which was dead in
// production for the same reason (verified 3 Dec 2026: panel showed
// "No history yet" after many live checks).

import { kvs } from '@forge/kvs';
import { WEIGHTS, DEFAULT_BANDS, TUNABLE_WEIGHTS, POLICY_PRESETS, SEV_HARD_GATE_MODES, RUNBOOK_SLA_HOURS_MIN, RUNBOOK_SLA_HOURS_MAX, RUNBOOK_SLA_HOURS_DEFAULT } from './scoring.js';
import { unwrapEntityProperty } from './props.js';

// Named policy presets (fix ronde 17 — the definitions live in scoring.js
// so the frontend can import them; the helpers live here, next to
// validateConfig, so a preset always goes through the same validation as
// a hand-tuned config). getPolicyPreset returns a deep copy (mutating the
// result never touches the definition); applyPolicyPreset returns the raw
// config object to save (weights + bands + default SLA), or null for an
// unknown id. Applying 'standard' yields the published defaults
// (customized: false); 'strict' / 'hotfix' yield customized: true.
export function getPolicyPreset(id) {
  const preset = POLICY_PRESETS.find((p) => p.id === String(id || '').trim().toLowerCase());
  if (!preset) return null;
  return { id: preset.id, label: preset.label, description: preset.description, weights: { ...preset.weights }, bands: { ...preset.bands }, sevHardGate: preset.sevHardGate || 'off' };
}

export function applyPolicyPreset(id) {
  const preset = getPolicyPreset(id);
  if (!preset) return null;
  return { weights: { ...preset.weights }, bands: { ...preset.bands }, runbookSlaHours: RUNBOOK_SLA_HOURS_DEFAULT, sevHardGate: preset.sevHardGate || 'off' };
}

// Jira project property that carries the same config JSON. Read with
// read:jira-work from any install; written by a project admin via REST
// (the app holds write:jira-work since round 15, used only for audit
// comments — see src/audit.js).
export const PROJECT_CONFIG_PROPERTY_KEY = 'shipcheck-config';

// Only these weights are tunable per project — the ones teams actually argue
// about. Caps and day-counts stay at defaults so a bad config cannot zero
// the score or disable a whole rule family by accident. Fix ronde 19
// (rank 4a): the eight remaining per-rule deduction weights join the
// tunable set (see TUNABLE_WEIGHTS in scoring.js). Every new range caps
// at 20 — at or below twice the published default — so no single tuned
// weight can dominate the score on its own.
const WEIGHT_RANGES = {
  blockerEach: [0, 30],
  openChildrenRatioMax: [0, 40],
  prUnapprovedEach: [0, 20],
  prFailedChecksEach: [0, 20],
  incidentSevEach: [0, 20],
  dueOverdue: [0, 30],
  dueSoon: [0, 20],
  noDecisionPage: [0, 20],
  staleDecisionPage: [0, 20],
  noTestEvidence: [0, 20],
  noRollbackSection: [0, 20],
  staleRunbook: [0, 20],
  staleActivity: [0, 20],
  overloadedAssigneeEach: [0, 20],
};

const BAND_RANGES = {
  readyAt: [50, 100],
  atRiskAt: [0, 99],
};

// The runbook-freshness SLA bounds live in src/scoring.js (the frontend
// imports them from there — this module imports @forge/kvs, backend-only).

export const projectConfigKey = (projectKey) =>
  `project-config:${String(projectKey || '').trim().toUpperCase()}`;

export function defaultConfig() {
  return { weights: { ...WEIGHTS }, bands: { ...DEFAULT_BANDS }, runbookSlaHours: RUNBOOK_SLA_HOURS_DEFAULT, sevHardGate: 'off', customized: false };
}

function clampNumber(value, [min, max], fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

// Pure: validate a raw config object (from KVS or from a save request).
// Unknown keys are ignored; out-of-range values are clamped and reported.
// Returns { config, errors } where config is always a complete, safe config.
export function validateConfig(raw) {
  const config = defaultConfig();
  const errors = [];
  if (!raw || typeof raw !== 'object') return { config, errors };
  const rawWeights = raw.weights && typeof raw.weights === 'object' ? raw.weights : {};
  for (const key of TUNABLE_WEIGHTS) {
    if (!(key in rawWeights)) continue;
    const clamped = clampNumber(rawWeights[key], WEIGHT_RANGES[key], WEIGHTS[key]);
    if (clamped !== Number(rawWeights[key])) {
      errors.push(`${key} clamped to ${clamped} (was ${rawWeights[key]})`);
    }
    config.weights[key] = clamped;
  }
  const rawBands = raw.bands && typeof raw.bands === 'object' ? raw.bands : {};
  for (const key of Object.keys(BAND_RANGES)) {
    if (!(key in rawBands)) continue;
    const clamped = clampNumber(rawBands[key], BAND_RANGES[key], DEFAULT_BANDS[key]);
    if (clamped !== Number(rawBands[key])) {
      errors.push(`${key} clamped to ${clamped} (was ${rawBands[key]})`);
    }
    config.bands[key] = clamped;
  }
  if (config.bands.atRiskAt >= config.bands.readyAt) {
    errors.push(
      `atRiskAt (${config.bands.atRiskAt}) must be below readyAt (${config.bands.readyAt}); both reset to defaults`,
    );
    config.bands = { ...DEFAULT_BANDS };
  }
  if (raw.runbookSlaHours !== undefined) {
    const clamped = clampNumber(raw.runbookSlaHours, [RUNBOOK_SLA_HOURS_MIN, RUNBOOK_SLA_HOURS_MAX], RUNBOOK_SLA_HOURS_DEFAULT);
    if (clamped !== Number(raw.runbookSlaHours)) {
      errors.push(`runbookSlaHours clamped to ${clamped} (was ${raw.runbookSlaHours})`);
    }
    config.runbookSlaHours = clamped;
  }
  // SEV-1 hard gate (fix ronde 19, rank 4b): 'off' | 'sev1' |
  // 'sev1-sev2'. An unknown value is NOT clamped silently — it is
  // rejected back to 'off' and reported, so a typo can never switch a
  // gate on (or off) by accident.
  if (raw.sevHardGate !== undefined) {
    const mode = String(raw.sevHardGate || '').trim().toLowerCase();
    if (SEV_HARD_GATE_MODES.includes(mode)) {
      config.sevHardGate = mode;
    } else {
      errors.push(`sevHardGate '${raw.sevHardGate}' is not one of ${SEV_HARD_GATE_MODES.join(', ')} — reset to 'off'`);
      config.sevHardGate = 'off';
    }
  }
  config.customized =
    TUNABLE_WEIGHTS.some((k) => config.weights[k] !== WEIGHTS[k]) ||
    config.bands.readyAt !== DEFAULT_BANDS.readyAt ||
    config.bands.atRiskAt !== DEFAULT_BANDS.atRiskAt ||
    config.runbookSlaHours !== RUNBOOK_SLA_HOURS_DEFAULT ||
    config.sevHardGate !== 'off';
  return { config, errors };
}

export async function getProjectConfig(projectKey, deps = {}) {
  const fetchProperty = typeof deps.fetchProperty === 'function' ? deps.fetchProperty : null;
  const store = deps.store || kvs;
  // 1. Jira project property — the single source readable from every
  // install (panel, Rovo, MCP). A malformed property is ignored, not fatal.
  if (fetchProperty) {
    try {
      const fromProperty = await fetchProperty(projectKey);
      if (fromProperty && typeof fromProperty === 'object') {
        // Fix round 19 (P0): a fetchProperty that returns the raw Jira
        // {key, value} wrapper is unwrapped here too (the fetch layer
        // already unwraps; this is defense in depth for any other
        // fetchProperty implementation). Without it, validateConfig saw
        // only unknown keys and the mirrored property changed nothing.
        const { config } = validateConfig(unwrapEntityProperty(fromProperty));
        return { ...config, source: 'project-property' };
      }
    } catch {
      // Fall through to KVS.
    }
  }
  // 2. Forge KVS (what the dashboard writes). 3. Defaults.
  try {
    const stored = await store.get(projectConfigKey(projectKey));
    if (!stored) return { ...defaultConfig(), source: 'defaults' };
    const { config } = validateConfig(stored);
    return { ...config, source: 'kvs' };
  } catch (e) {
    // KVS unavailable (e.g. storage:app scope not yet consented) — score
    // with defaults rather than failing the panel.
    return { ...defaultConfig(), source: 'defaults' };
  }
}

// Validates, persists, and returns { ok, config, errors, propertyBody,
// mirror }. Never throws. The dashboard writes KVS (Jira install); the
// returned propertyBody is the exact JSON a project admin mirrors to the
// project property once, so Rovo/MCP read the same weights.
export async function saveProjectConfig(projectKey, raw, store = kvs) {
  const { config, errors } = validateConfig(raw);
  try {
    await store.set(projectConfigKey(projectKey), config);
    return {
      ok: true,
      config,
      errors,
      propertyBody: { weights: config.weights, bands: config.bands, runbookSlaHours: config.runbookSlaHours, sevHardGate: config.sevHardGate },
      mirror:
        `Saved for the panel and dashboard. Rovo/MCP read the Jira project property instead (Forge storage is separate per install): ` +
        `a project admin mirrors these weights once with PUT /rest/api/3/project/${String(projectKey || '').trim().toUpperCase()}/properties/${PROJECT_CONFIG_PROPERTY_KEY} and the JSON in propertyBody.`,
    };
  } catch (e) {
    return {
      ok: false,
      config,
      errors: [...errors, `Could not save: ${String(e?.message || e).slice(0, 120)}`],
    };
  }
}
