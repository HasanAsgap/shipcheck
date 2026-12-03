// Drift trigger (G7, fix round 4; comment event added round 5): re-score an
// issue when it changes.
//
// On `avi:jira:updated:issue` (any FIELD modified) or
// `avi:jira:commented:issue` (a comment created or edited) the handler
// re-runs the same deterministic engine (collectReadiness) for the changed
// issue. That call records a score snapshot in KVS (src/history.js), so the
// TrendPanel fills up over time instead of only when someone opens the
// panel — and a verdict flip is visible in the history. The trigger runs
// WITHOUT user context, so Teamwork Graph calls are skipped (no cloudId)
// and the JQL fallback applies; the score itself is identical in structure,
// source 'jira-only'.
//
// The handler never throws: a bad event is logged and ignored. It never
// writes to Jira — it only reads and records a snapshot.
//
// WHY the comment event exists (round-5 finding, verified against the
// Atlassian Forge events reference 4 Dec 2026): `avi:jira:updated:issue`
// fires on field changes ONLY — on Jira Cloud, comments do NOT fire it
// (comments were removed from issue_updated). The round-4 live verification
// used a comment on SHIP-1 as the stimulus, so the trigger could never
// have fired — the code was not at fault, the test was. The comment event
// closes that gap: its payload carries the same `issue` object, so
// issueKeyFromEvent works unchanged. Scope for both events is
// read:jira-work, already held. NOTE: Forge delivers trigger events on a
// platform queue that can take up to 3 minutes — see docs/JUDGES.md for
// the exact verification steps (change a field, wait 3+ min, look for
// BOTH `drift-trigger-done` and `readiness-computed` in the Forge logs).
//
// DEPENDS ON G1 (storage:app scope): without it the snapshot write fails
// silently and the trigger is a no-op for history (the score is still
// computed and logged). Verification (production): edit any SHIP issue in
// the browser, then check the Forge logs for a `readiness-computed` line
// with that key and no trigger invocation — see docs/JUDGES.md.
import { collectReadiness } from './jira.js';

const log = (event, data) => console.log(JSON.stringify({ shipcheck: event, ...data }));

// Pure: the issue key from an avi:jira:updated:issue or
// avi:jira:commented:issue event payload. Forge sends the issue under
// event.issue.key (and sometimes issueKey).
export function issueKeyFromEvent(event) {
  const key = event?.issue?.key || event?.issueKey || event?.key || '';
  return String(key).trim().toUpperCase();
}

export async function handler(event) {
  try {
    const key = issueKeyFromEvent(event);
    if (!key) {
      log('drift-trigger-ignored', { reason: 'no-issue-key', eventType: event?.eventType || null });
      return;
    }
    const r = await collectReadiness(key, {});
    log('drift-trigger-done', { key, eventType: event?.eventType || null, ok: r.ok, score: r.ok ? r.readiness.score : null });
  } catch (e) {
    log('drift-trigger-failed', { error: String(e?.message || e).slice(0, 160) });
  }
}
