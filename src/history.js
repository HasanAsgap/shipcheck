// Score history (trend) for ShipCheck, backed by Forge KVS (@forge/kvs v1).
//
// Every successful readiness computation appends a snapshot { score, band, at }
// under `history:<ISSUEKEY>`, keeping the last MAX_SNAPSHOTS (20). A snapshot
// is appended only when the score/band changed or the last snapshot is older
// than 24h, so repeated panel reloads do not spam identical points.
//
// KVS is best-effort and NEVER breaks scoring: record/get swallow all errors
// and return nothing/[] on failure. The panel shows "no history yet" instead
// of failing when KVS is empty or unavailable.
//
// Why this exists (winner research, 3 Dec 2026): no 2026 competitor README
// describes a per-issue score trend — darendrarp's ShipCheck has KVS +
// "history" as an undifferentiated feature word and ShipGate persists verdict
// transitions, but neither shows a score-over-time trend. This is the trend
// gap, implemented as time-based snapshots (version tagging is a follow-up:
// the issue payload has no fixVersion in the current input shape).
import { kvs } from '@forge/kvs';

export const MAX_SNAPSHOTS = 20;
export const SNAPSHOT_MIN_AGE_MS = 24 * 60 * 60 * 1000;

export const historyKey = (issueKey) => `history:${String(issueKey || '').trim().toUpperCase()}`;

// Pure: does a new snapshot add information over the stored history?
export function shouldAppend(history, snapshot) {
  if (!Array.isArray(history) || history.length === 0) return true;
  const last = history[history.length - 1];
  if (last.score !== snapshot.score || last.band !== snapshot.band) return true;
  const lastAt = Date.parse(last.at || '') || 0;
  const now = Date.parse(snapshot.at || '') || Date.now();
  return now - lastAt >= SNAPSHOT_MIN_AGE_MS;
}

// Pure: append one snapshot and trim to MAX_SNAPSHOTS (newest kept).
export function appendSnapshot(history, snapshot) {
  const next = [...(Array.isArray(history) ? history : []), snapshot];
  return next.slice(-MAX_SNAPSHOTS);
}

export async function recordSnapshot(issueKey, readiness) {
  try {
    if (!readiness || typeof readiness.score !== 'number') return;
    const key = historyKey(issueKey);
    const snapshot = { score: readiness.score, band: readiness.band, at: new Date().toISOString() };
    const current = (await kvs.get(key)) || [];
    if (!shouldAppend(current, snapshot)) return;
    await kvs.set(key, appendSnapshot(current, snapshot));
  } catch (e) {
    // History is best-effort: a KVS outage must never break the score.
    console.log(
      JSON.stringify({ shipcheck: 'history-record-failed', key: issueKey, error: String(e?.message || e).slice(0, 120) }),
    );
  }
}

export async function getHistory(issueKey) {
  try {
    const history = (await kvs.get(historyKey(issueKey))) || [];
    return Array.isArray(history) ? history : [];
  } catch (e) {
    return [];
  }
}
