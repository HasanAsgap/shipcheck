// Drift trigger (G7, fix round 4): re-score an issue when it changes.
//
// On `avi:jira:updated:issue` the handler re-runs the same deterministic
// engine (collectReadiness) for the changed issue. That call records a
// score snapshot in KVS (src/history.js), so the TrendPanel fills up over
// time instead of only when someone opens the panel — and a verdict flip
// is visible in the history. The trigger runs WITHOUT user context, so
// Teamwork Graph calls are skipped (no cloudId) and the JQL fallback
// applies; the score itself is identical in structure, source 'jira-only'.
//
// The handler never throws: a bad event is logged and ignored. It never
// writes to Jira — it only reads and records a snapshot.
//
// DEPENDS ON G1 (storage:app scope): without it the snapshot write fails
// silently and the trigger is a no-op for history (the score is still
// computed and logged). Verification (production): edit any SHIP issue in
// the browser, then check the Forge logs for a `readiness-computed` line
// with that key and no trigger invocation — see the fix round 4 report.
import { collectReadiness } from './jira.js';

const log = (event, data) => console.log(JSON.stringify({ shipcheck: event, ...data }));

// Pure: the issue key from an avi:jira:updated:issue event payload.
// Forge sends the issue under event.issue.key (and sometimes issueKey).
export function issueKeyFromEvent(event) {
  const key = event?.issue?.key || event?.issueKey || event?.key || '';
  return String(key).trim().toUpperCase();
}

export async function handler(event) {
  try {
    const key = issueKeyFromEvent(event);
    if (!key) {
      log('drift-trigger-ignored', { reason: 'no-issue-key' });
      return;
    }
    const r = await collectReadiness(key, {});
    log('drift-trigger-done', { key, ok: r.ok, score: r.ok ? r.readiness.score : null });
  } catch (e) {
    log('drift-trigger-failed', { error: String(e?.message || e).slice(0, 160) });
  }
}
