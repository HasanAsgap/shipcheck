// Ship-gate mode storage (fix round 9; `note` mode added round 12).
//
// The gate mode (off / warn / note / block) lives in TWO places, by design:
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
import { unwrapEntityProperty } from './props.js';
import { recordGovEvent } from './govlog.js';

export const GATE_PROPERTY_KEY = 'shipcheck-ship-gate';
export const GATE_MODES = ['off', 'warn', 'note', 'block'];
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
      // Fix round 19 (P0): unwrap the Jira {key, value} wrapper here too
      // (the fetch layer already unwraps; defense in depth). Without it,
      // parseGateMode saw no `.mode` on the wrapper and fell back to
      // `warn`, so a mirrored gate-mode property changed nothing.
      if (fromProperty != null) return { mode: parseGateMode(unwrapEntityProperty(fromProperty)), source: 'property' };
    } catch {
      // Fall through to defaults.
    }
  }
  return { mode: DEFAULT_GATE_MODE, source: 'defaults' };
}

// Ship-gate last-run marker (fix round 11): proof that Jira has EVER
// invoked the validator on this project. Declaring the
// jira:workflowValidator module in the manifest only REGISTERS the
// validator in Jira — a project admin must still ADD it to a workflow
// transition (Project settings > Workflows) before Jira ever calls it.
// Before round 11 nobody had done that on the demo site: the 4 Dec 2026
// live test (block mode, SHIP-6 + Highest blocker SHIP-7) sailed to Done
// with zero `ship-gate-decision` log lines — the function was never
// invoked, so the gate could not block anything. A missing marker means
// "not attached to any transition yet", not "broken": the settings page
// shows it, so an admin can tell the two apart without reading logs.

export const gateLastRunKey = (projectKey) =>
  `gate-last-run:${String(projectKey || '').trim().toUpperCase()}`;

// Ship-gate override reason (fix round 14, P0-4a — Shipcast "Reason" parity
// WITHOUT a new scope). Note mode used to record only that a ship went
// through with blockers; the reason lived in a manual comment on the epic
// (or nowhere). Now a project admin writes the reason once on the settings
// page and it is stored in Forge KVS (`gate-override-reason:<PROJECT>` —
// storage:app is already held, no new scope, no re-consent). The validator
// attaches the stored reason to every 'note' decision in the Forge log
// entry and in the last-run marker, so the audit trail reads
// "shipped with SHIP-5 open because: <reason>" instead of a bare "note".
// The reason is the project's current standing reason (one per project,
// overwritten on save) — not per-transition, because a Jira validator
// cannot ask for input mid-transition (it returns allow/deny only).
// An auto audit COMMENT on the epic itself is posted by the validator
// for note/block/reviewer-approved decisions (write:jira-work, added
// in round 15 — see src/audit.js). The reason text is admin-supplied
// and shown back only on the settings page (project admins) and in the
// Forge log — never printed into a validator error shown to another user.

export const gateOverrideReasonKey = (projectKey) =>
  `gate-override-reason:${String(projectKey || '').trim().toUpperCase()}`;

export const MAX_OVERRIDE_REASON_LENGTH = 500;

// Pure: normalize a stored/submitted reason. Accepts a bare string or a
// wrapped { reason }. Trims; empty (or missing/non-string) → null;
// longer than MAX_OVERRIDE_REASON_LENGTH → truncated (never rejected —
// a long reason is still a reason, and rejecting a save over length
// would lose the admin's text).
export function parseOverrideReason(raw) {
  const r = typeof raw === 'string' ? raw : raw?.reason;
  if (typeof r !== 'string') return null;
  const trimmed = r.trim();
  if (!trimmed) return null;
  return trimmed.length > MAX_OVERRIDE_REASON_LENGTH
    ? trimmed.slice(0, MAX_OVERRIDE_REASON_LENGTH)
    : trimmed;
}

// Read the stored override reason for a project. Returns
// { reason, updatedAt } or null when none is stored. Never throws.
export async function getOverrideReason(projectKey, store = kvs) {
  try {
    const v = await store.get(gateOverrideReasonKey(projectKey));
    if (v == null || typeof v !== 'object') return null;
    const reason = parseOverrideReason(v);
    if (!reason) return null;
    return { reason, updatedAt: typeof v.updatedAt === 'number' ? v.updatedAt : null };
  } catch {
    return null;
  }
}

// Validate + persist an override reason from the settings page. An empty
// reason is rejected (nothing to store); a long one is truncated, not
// rejected. Returns { ok, reason, updatedAt } or { ok: false, errors }.
// Never throws.
export async function saveOverrideReason(projectKey, reason, store = kvs) {
  const key = String(projectKey || '').trim().toUpperCase();
  const parsed = parseOverrideReason(reason);
  if (!parsed) {
    return { ok: false, errors: ['Give an override reason — an empty reason is not stored.'] };
  }
  try {
    const record = { reason: parsed, updatedAt: Date.now() };
    await store.set(gateOverrideReasonKey(key), record);
    try {
      await recordGovEvent('project', key, { kind: 'reason-change' }, store);
    } catch {
      // The log is an audit trail — a failure never breaks the save.
    }
    return { ok: true, ...record };
  } catch (e) {
    return { ok: false, errors: [`Could not save: ${String(e?.message || e).slice(0, 120)}`] };
  }
}

// Pure: build the last-run marker object. The reason is included only
// when non-empty, so older markers (no reason) keep their shape.
export function gateRunInfo({ issueKey, mode, decision, reason }) {
  const info = {
    updatedAt: Date.now(),
    issueKey: String(issueKey || ''),
    mode: String(mode || ''),
    decision: String(decision || ''),
  };
  const parsed = parseOverrideReason(reason);
  if (parsed) info.reason = parsed;
  return info;
}

// Pure: one-line human rendering of a last-run marker for the setup
// card (fix round 20 — interpolating the marker object printed
// "[object Object]"). Mirrors the settings page line: "5/12/2026,
// 01:22:06 on SBOX-12 — decision warn (mode warn)". Missing pieces are
// omitted, never printed as "undefined" — old markers may carry `at`
// instead of `updatedAt`, or no decision/mode at all. Returns null when
// nothing meaningful can be said.
export function formatGateLastRun(lastRun) {
  if (!lastRun || typeof lastRun !== 'object') return null;
  const raw = lastRun.updatedAt ?? lastRun.at;
  const d = raw != null ? new Date(raw) : null;
  const when = d && !Number.isNaN(d.getTime()) ? d.toLocaleString() : null;
  const head = [when, lastRun.issueKey ? `on ${lastRun.issueKey}` : null].filter(Boolean).join(' ');
  const tail = [
    lastRun.decision ? `decision ${lastRun.decision}` : null,
    lastRun.mode ? `(mode ${lastRun.mode})` : null,
  ].filter(Boolean).join(' ');
  const out = [head, tail].filter(Boolean).join(' — ');
  return out || null;
}

// Best-effort: record that the validator ran (mode + decision + issue).
// Never throws; a storage failure must never change the gate decision.
// The decision is also appended to the issue's governance log (fix
// round 20) — best-effort inside its own guard, so a log failure never
// flips this function's true/false about the marker itself.
export async function recordGateRun(projectKey, info, store = kvs) {
  try {
    const record = gateRunInfo(info || {});
    await store.set(gateLastRunKey(projectKey), record);
    try {
      await recordGovEvent('issue', record.issueKey, {
        kind: 'validator-decision',
        issueKey: record.issueKey,
        decision: record.decision,
        mode: record.mode,
        ...(record.reason ? { reason: record.reason } : {}),
      }, store);
    } catch {
      // The log is an audit trail, not the marker — ignore.
    }
    return true;
  } catch {
    return false;
  }
}

// Read the last-run marker (null when the validator has never run here).
// Never throws.
export async function getGateLastRun(projectKey, store = kvs) {
  try {
    const v = await store.get(gateLastRunKey(projectKey));
    if (v == null || typeof v !== 'object') return null;
    return v;
  } catch {
    return null;
  }
}

// Validate + persist a mode from the settings page. Rejects unknown modes
// (never silently defaults a save). Returns { ok, mode, source,
// propertyBody, mirror } on success so the page can show the one-REST-call
// mirror for the project property. Never throws.
export async function saveGateMode(projectKey, mode, store = kvs) {
  const key = String(projectKey || '').trim().toUpperCase();
  const m = String(mode || '').trim().toLowerCase();
  if (!GATE_MODES.includes(m)) {
    return { ok: false, errors: [`Unknown gate mode ${JSON.stringify(mode)} — use off, warn, note, or block.`] };
  }
  try {
    await store.set(gateModeKey(key), { mode: m, updatedAt: Date.now() });
    try {
      await recordGovEvent('project', key, { kind: 'mode-change', mode: m }, store);
    } catch {
      // The log is an audit trail — a failure never breaks the save.
    }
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
