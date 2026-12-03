// Add-only risk cache for the ShipCheck ship gate (fix round 8).
//
// PROBLEM: a `jira:workflowValidator` runs WITHOUT a user, so it cannot
// read Jira as the viewing user the way the panel, Rovo and MCP do
// (src/jira.js reads asUser first). A validator that re-read asApp would
// enforce — and NAME in its error — blockers the transitioning user is not
// allowed to see. Shipcast (Chetan Basuray, Devpost 26 Nov 2026) solved
// the same problem with an add-only cache, and ShipCheck copies the
// pattern: every readiness computation (panel, Rovo, MCP, drift trigger)
// records the risk it saw, and the validator enforces the worst risk any
// viewer has seen.
//
// MERGE RULE (the whole point): risk is only ever ADDED by a read, never
// removed by absence. A cached blocker is dropped only on POSITIVE
// evidence — a later read that shows the same blocker key with a Done
// status. A read that simply does not SEE the blocker (restricted viewer,
// or the link was deleted) leaves it in place: absence is not evidence.
// The validator additionally re-checks the cached keys against the live
// links at transition time (src/validator.js) AND discovers blockers it
// has never seen (cold-start close, fix round 9), so a resolved or
// unlinked blocker never blocks a ship — the cache is the floor, the live
// check is the confirmation and the discovery, and a failed check fails
// OPEN (the ship goes through).
//
// Entries expire after 24 h (RISK_TTL_MS): a stale entry is treated as
// absent by the validator and is ignored by the next merge, so a cache
// that stops being refreshed can never block a release forever.
//
// Backed by Forge KVS (@forge/kvs v1, storage:app scope — the same scope
// as score history). KVS is best-effort and NEVER breaks scoring: every
// wrapper swallows its own errors and returns null.

import { kvs } from '@forge/kvs';
import { isDone } from './scoring.js';

export const RISK_TTL_MS = 24 * 60 * 60 * 1000;

export const riskCacheKey = (issueKey) =>
  `risk-cache:${String(issueKey || '').trim().toUpperCase()}`;

// Pure: is this cached entry still fresh enough to enforce?
export function isRiskEntryFresh(entry, nowMs = Date.now()) {
  if (!entry || typeof entry !== 'object') return false;
  const at = Number(entry.updatedAt || 0);
  if (!Number.isFinite(at) || at <= 0) return false;
  return nowMs - at <= RISK_TTL_MS;
}

// Pure: merge a fresh readiness read into the cached entry.
// `blockers` is the engine input list [{ key, summary, status, priority }].
// Returns the merged entry (never null when blockers is an array).
export function mergeRiskEntry(oldEntry, blockers, score, band, nowMs = Date.now()) {
  const key = (b) => String(b?.key || '').trim().toUpperCase();
  const byKey = new Map();
  if (isRiskEntryFresh(oldEntry, nowMs)) {
    for (const b of Array.isArray(oldEntry.blockers) ? oldEntry.blockers : []) {
      if (key(b)) byKey.set(key(b), { key: key(b), summary: b.summary || '', priority: b.priority || null, critical: b.critical === true });
    }
  }
  for (const b of Array.isArray(blockers) ? blockers : []) {
    const k = key(b);
    if (!k) continue;
    // Positive evidence of resolution: the blocker is Done — drop it.
    if (isDone(b.status)) {
      byKey.delete(k);
      continue;
    }
    const critical = /^(highest|critical)$/i.test(String(b.priority || '').trim());
    byKey.set(k, { key: k, summary: b.summary || '', priority: b.priority || null, critical });
  }
  return {
    issueKey: String(oldEntry?.issueKey || '').trim().toUpperCase(),
    score: typeof score === 'number' ? score : null,
    band: band || null,
    blockers: [...byKey.values()],
    updatedAt: nowMs,
  };
}

// Read one cached entry. Returns null when absent, stale, or unreadable.
export async function readRiskCache(issueKey, store = kvs) {
  try {
    const entry = await store.get(riskCacheKey(issueKey));
    if (!isRiskEntryFresh(entry)) return null;
    return entry;
  } catch {
    return null;
  }
}

// Record the risk from one readiness computation. Best-effort: never
// throws, never breaks the score — a cache failure is invisible.
export async function recordRisk(issueKey, blockers, score, band, store = kvs) {
  try {
    const key = String(issueKey || '').trim().toUpperCase();
    if (!key) return null;
    let old = null;
    try {
      old = await store.get(riskCacheKey(key));
    } catch {
      old = null;
    }
    const merged = mergeRiskEntry(old, blockers, score, band);
    merged.issueKey = key;
    await store.set(riskCacheKey(key), merged);
    return merged;
  } catch {
    return null;
  }
}
