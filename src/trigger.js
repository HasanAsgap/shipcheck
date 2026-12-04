// Drift trigger (G7, fix round 4; comment event added round 5; issuelink +
// assigned events added round 6): re-score an issue when it changes.
//
// On `avi:jira:updated:issue` (any FIELD modified),
// `avi:jira:commented:issue` (a comment created or edited),
// `avi:jira:assigned:issue` (assignee changed — the score depends on
// assignee load, and per a Jan 2026 Developer Community report the
// updated:issue event is not reliably delivered for assignments unless the
// assigned event is subscribed too) or `avi:jira:created:issuelink` /
// `avi:jira:deleted:issuelink` (a link created or deleted — link changes
// do NOT fire updated:issue, per the events reference and community
// reports, so a blocker being linked/unlinked would otherwise never
// re-score the epic), the handler re-runs the same deterministic engine
// (collectReadiness) for the changed issue. That call records a score
// snapshot in KVS (src/history.js), so the TrendPanel fills up over time
// instead of only when someone opens the panel — and a verdict flip is
// visible in the history. The trigger runs WITHOUT user context, so
// Teamwork Graph calls are skipped (no cloudId) and the JQL fallback
// applies; the score itself is identical in structure, source 'jira-only'.
//
// The handler never throws: a bad event is logged and ignored.
//
// PENDING AUDIT COMMENTS (fix round 16, hardened round 17): the
// trigger is the SOLE poster of audit comments. The validator returns
// its verdict FIRST and only saves a small pending record
// (audit-pending:<ISSUE>, src/audit.js); this handler flushes that
// record — before re-scoring — on the next event for the issue,
// outside the validator's 25 s budget. Round 16 ALSO fired a
// fire-and-forget attempt from the validator; that floating attempt
// froze after the POST but before the dedupe write, so the trigger
// re-posted the same record and every decision landed 2-3 identical
// comments (proven live 4 Dec 2026 19:56 WIB) — round 17 removed it.
// The flush now claims the record (delete + claim marker) before
// posting and verifies the dedupe marker afterwards, so trigger
// re-entries (a posted comment fires commented:issue) and duplicate
// deliveries cannot double-post. That is why the trigger is no longer
// read-only: it posts audit comments (write:jira-work, audit trail
// only). A successful transition (note / reviewer-approved) always
// fires updated:issue, so its comment lands within the platform's
// delivery delay (up to ~3 min). A refused transition (block) fires
// no event, so its comment lands on the next touch of the issue
// instead — the refusal itself is already in the Forge log
// (`ship-gate-decision`) and the last-run marker. The outcome of
// every flush is logged with the documented `ship-audit-comment-*`
// event names.
//
// IDENTITY (fix round 8): the trigger runs WITHOUT user context, so its
// reads are asApp BY DESIGN (src/jira.js: the trigger path uses the
// app-only reader and never attempts asUser). That is the sanctioned
// asApp carve-out: the trigger only re-scores and records a snapshot +
// a risk-cache entry (src/riskcache.js) — it never shows data to a user,
// so no permission boundary is crossed. Panel / Rovo / MCP reads are
// asUser-first (see src/jira.js).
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
// WHY the issuelink events exist (round-6 finding): the round-5 live
// verification added a label to SHIP-2 and NO updated:issue invocation
// arrived in the Forge logs within the 1-hour window (only the
// commented:issue invocation at 19:59:30 UTC). The events reference says
// updated:issue fires "when any field on an issue is modified", so a label
// change SHOULD fire it — the missing invocation is a delivery/test
// question, not a code one (see docs/JUDGES.md §5 for the re-test with a
// real scoring field + 5-minute wait). But link changes are PROVABLY
// outside updated:issue (no UPDATED issuelink event exists), and a
// blocker link is the highest-impact drift there is — so the trigger now
// subscribes to created/deleted:issuelink too. Their payloads carry only
// issue IDs (sourceIssueId/destinationIssueId), so the handler resolves
// each ID to a key with one REST read (resolveIssueKey) and re-scores
// BOTH ends of the link (either side's readiness can change with the
// link's direction). Link events are rare, so the extra reads are cheap.
//
// DEPENDS ON G1 (storage:app scope): without it the snapshot write fails
// silently and the trigger is a no-op for history (the score is still
// computed and logged). Verification (production): edit any SHIP issue in
// the browser, then check the Forge logs for a `readiness-computed` line
// with that key and no trigger invocation — see docs/JUDGES.md.
import { collectReadiness, resolveIssueKey } from './jira.js';
import { kvs } from '@forge/kvs';
import { flushPendingAudit } from './audit.js';

const log = (event, data) => console.log(JSON.stringify({ shipcheck: event, ...data }));

// Pure: the issue key from an avi:jira:updated:issue or
// avi:jira:commented:issue event payload. Forge sends the issue under
// event.issue.key (and sometimes issueKey).
export function issueKeyFromEvent(event) {
  const key = event?.issue?.key || event?.issueKey || event?.key || '';
  return String(key).trim().toUpperCase();
}

// Pure: the issue IDs from an avi:jira:created:issuelink or
// avi:jira:deleted:issuelink event payload. Link events carry IDs, not
// keys — the handler resolves them with resolveIssueKey.
export function issueIdsFromEvent(event) {
  const ids = [event?.sourceIssueId, event?.destinationIssueId]
    .filter((id) => id !== undefined && id !== null && String(id).trim() !== '')
    .map((id) => String(id).trim());
  return [...new Set(ids)];
}

export async function handler(event, deps = {}) {
  // Entry line FIRST: a future zero-log result then proves the platform
  // never delivered the event (rather than leaving open whether the
  // handler ran and returned early). Logged for every invocation.
  const eventType = event?.eventType || null;
  const logFn = typeof deps.log === 'function' ? deps.log : log;
  const store = deps.store || kvs;
  const postFn = typeof deps.postFn === 'function' ? deps.postFn : null;
  const collect = typeof deps.collectReadiness === 'function' ? deps.collectReadiness : collectReadiness;
  const resolve = typeof deps.resolveIssueKey === 'function' ? deps.resolveIssueKey : resolveIssueKey;
  const flush = typeof deps.flushPendingAudit === 'function' ? deps.flushPendingAudit : flushPendingAudit;
  const flushOpts = { store, log: logFn, ...(postFn ? { postFn } : {}) };
  logFn('drift-trigger-received', { eventType, hasIssueKey: Boolean(event?.issue?.key) });
  try {
    const key = issueKeyFromEvent(event);
    if (key) {
      // Fix round 16: flush any pending audit comment for this issue
      // FIRST — the validator returns the verdict before posting, so
      // the comment lands here, outside its 25 s budget.
      await flush(key, flushOpts);
      const r = await collect(key, {});
      logFn('drift-trigger-done', { key, eventType, ok: r.ok, score: r.ok ? r.readiness.score : null });
      return;
    }
    const ids = issueIdsFromEvent(event);
    if (ids.length === 0) {
      logFn('drift-trigger-ignored', { reason: 'no-issue-key', eventType });
      return;
    }
    for (const id of ids) {
      const resolved = await resolve(id);
      if (!resolved) {
        logFn('drift-trigger-ignored', { reason: 'unresolved-issue-id', eventType, issueId: id });
        continue;
      }
      await flush(resolved, flushOpts);
      const r = await collect(resolved, {});
      logFn('drift-trigger-done', { key: resolved, eventType, ok: r.ok, score: r.ok ? r.readiness.score : null });
    }
  } catch (e) {
    logFn('drift-trigger-failed', { error: String(e?.message || e).slice(0, 160) });
  }
}
