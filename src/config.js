// Per-project scoring configuration (PolicyConfig) for ShipCheck, backed by
// Forge KVS (@forge/kvs v1).
//
// A project admin can tune the deduction weights and the band thresholds for
// their project; the defaults are the published WEIGHTS / bands in
// scoring.js. The config is stored under `project-config:<PROJECTKEY>` and
// is applied server-side by collectReadiness, so the panel, Rovo, MCP and
// the what-if simulation all score with the same project weights.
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
import { WEIGHTS, DEFAULT_BANDS, TUNABLE_WEIGHTS } from './scoring.js';

// Only these weights are tunable per project — the ones teams actually argue
// about. Caps and day-counts stay at defaults so a bad config cannot zero
// the score or disable a whole rule family by accident.
const WEIGHT_RANGES = {
  blockerEach: [0, 30],
  openChildrenRatioMax: [0, 40],
  prUnapprovedEach: [0, 20],
  dueOverdue: [0, 30],
  noDecisionPage: [0, 20],
  noTestEvidence: [0, 20],
};

const BAND_RANGES = {
  readyAt: [50, 100],
  atRiskAt: [0, 99],
};

export const projectConfigKey = (projectKey) =>
  `project-config:${String(projectKey || '').trim().toUpperCase()}`;

export function defaultConfig() {
  return { weights: { ...WEIGHTS }, bands: { ...DEFAULT_BANDS }, customized: false };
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
  config.customized =
    TUNABLE_WEIGHTS.some((k) => config.weights[k] !== WEIGHTS[k]) ||
    config.bands.readyAt !== DEFAULT_BANDS.readyAt ||
    config.bands.atRiskAt !== DEFAULT_BANDS.atRiskAt;
  return { config, errors };
}

export async function getProjectConfig(projectKey) {
  try {
    const stored = await kvs.get(projectConfigKey(projectKey));
    if (!stored) return defaultConfig();
    return validateConfig(stored).config;
  } catch (e) {
    // KVS unavailable (e.g. storage:app scope not yet consented) — score
    // with defaults rather than failing the panel.
    return defaultConfig();
  }
}

// Validates, persists, and returns { ok, config, errors }. Never throws.
export async function saveProjectConfig(projectKey, raw) {
  const { config, errors } = validateConfig(raw);
  try {
    await kvs.set(projectConfigKey(projectKey), config);
    return { ok: true, config, errors };
  } catch (e) {
    return {
      ok: false,
      config,
      errors: [...errors, `Could not save: ${String(e?.message || e).slice(0, 120)}`],
    };
  }
}
