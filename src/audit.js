// Automatic audit comment on the epic (fix round 15).
//
// Before round 15 the audit trail for a ship-with-blockers lived only
// in the Forge logs + the settings-page last-run marker — places only
// an admin reads. The round-14 analysis (§5) named the gap: the audit
// trail should be visible ON THE ISSUE ITSELF, where a judge looks.
// That needs write:jira-work, which the app now holds (manifest.yml).
//
// WHAT IT WRITES: one comment per ship decision that matters —
// 'note' (shipped with blockers), 'block' (refused), and
// 'reviewer-approved' (shipped on a second person's approval). 'warn',
// 'allow' and 'off' never write: warn/allow happen on routine Done
// moves and would spam every transition. The comment is key-only for
// blockers (the same no-leak rule as the validator error, see
// src/validator.js): a summary the commenter saw must never be printed
// where a viewer who cannot see that blocker issue could read it.
//
// BEST-EFFORT, NEVER GATING: the comment is posted AFTER the gate
// decision is made and logged. A failed post (no scope yet, 403, 404,
// network) is logged as `ship-audit-comment-failed` and changes
// nothing — the ship still goes through (or stays blocked) exactly as
// decided. A duplicate is skipped by signature (KVS
// `audit-last:<ISSUE>`): re-attempting the same transition with the
// same blockers does not stack identical comments.
//
// The comment body is Atlassian Document Format (ADF) — Jira Cloud
// REST v3 requires it. The builder is pure; the poster takes an
// injectable postFn so tests never touch the network.

import * as forgeApi from '@forge/api';
const api = forgeApi.default;
const assumeTrustedRoute = forgeApi.assumeTrustedRoute;
import { kvs } from '@forge/kvs';

export const auditLastKey = (issueKey) =>
  `audit-last:${String(issueKey || '').trim().toUpperCase()}`;

// Pure: the comment text lines for one gate decision. Blockers are
// named by KEY only (no summaries — see the header). The score line
// is omitted when no score was recorded (live-discovery blocks have
// no cached score). The approval line appears only for
// 'reviewer-approved'.
export function auditCommentLines({ issueKey, mode, decision, score, band, blockers, overrideReason, approval }) {
  const key = String(issueKey || '').trim().toUpperCase();
  const keys = [...new Set((Array.isArray(blockers) ? blockers : []).map((k) => String(k || '').trim().toUpperCase()).filter(Boolean))];
  const lines = [`ShipCheck audit — ${key}: gate decision "${decision}" (mode ${mode}).`];
  if (typeof score === 'number') lines.push(`Score ${score}${band ? ` (${band})` : ''} at decision time.`);
  lines.push(keys.length > 0 ? `Open critical blockers: ${keys.join(', ')}.` : 'No open critical blockers.');
  if (typeof overrideReason === 'string' && overrideReason.trim()) {
    lines.push(`Override reason: ${overrideReason.trim()}.`);
  }
  if (decision === 'reviewer-approved' && approval) {
    const who = approval.reviewerName || approval.reviewerAccountId || 'a second reviewer';
    const when = typeof approval.approvedAt === 'number' ? new Date(approval.approvedAt).toISOString() : 'unknown time';
    lines.push(
      `Second-person approval: ${who} at ${when}` +
        (typeof approval.score === 'number' ? `, score at approval ${approval.score}` : '') +
        '.',
    );
  }
  lines.push('Posted by the ShipCheck app. Audit trail only — this comment never changes a gate decision.');
  return lines;
}

// Pure: build the ADF document for one gate decision.
export function buildAuditComment(args) {
  const lines = auditCommentLines(args || {});
  return {
    type: 'doc',
    version: 1,
    content: lines.map((text) => ({
      type: 'paragraph',
      content: [{ type: 'text', text }],
    })),
  };
}

// Pure: the dedupe signature for one gate decision. Two identical
// attempts (same mode, decision, blocker keys, approval identity +
// time) share a signature and the second post is skipped.
//
// Fix round 21 (P0): the decision's creation time is part of the
// signature. Before this, two genuinely different decisions with the
// same mode/decision/blockers shared one signature — the second
// decision's audit comment was silently skipped as a "duplicate"
// (proven live 5 Dec 2026: SBOX-12 Note 01:27 WIB posted, the next
// Note 01:59 WIB with identical inputs never landed within 5 min).
// Re-flushes of the SAME pending record share its createdAt, so the
// duplicate guard still works; a missing createdAt (records written
// before round 21) falls back to the old five-part shape, so old
// markers still compare equal.
export function auditSignature({ issueKey, mode, decision, blockers, approval, createdAt }) {
  const key = String(issueKey || '').trim().toUpperCase();
  const keys = [...new Set((Array.isArray(blockers) ? blockers : []).map((k) => String(k || '').trim().toUpperCase()).filter(Boolean))].sort();
  const who = approval ? `${approval.reviewerAccountId || ''}@${approval.approvedAt || ''}` : '';
  const parts = [key, mode || '', decision || '', keys.join(','), who];
  if (typeof createdAt === 'number' && Number.isFinite(createdAt)) parts.push(String(createdAt));
  return parts.join('|');
}

// Default poster: POST the comment as the app. Returns { id } on
// success; throws otherwise (the caller converts it to ok:false).
async function defaultPostFn(issueKey, adf) {
  const res = await api
    .asApp()
    .requestJira(assumeTrustedRoute(`/rest/api/3/issue/${encodeURIComponent(issueKey)}/comment`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: adf }),
    });
  if (!res.ok) throw new Error(`comment POST ${res.status}`);
  const json = await res.json();
  return { id: json?.id ?? null };
}

// Post an audit comment, best-effort. `deps` carries an injectable
// postFn (tests) and store (KVS, for dedupe). Returns
// { ok: true, id } | { ok: true, skipped: true } |
// { ok: false, error }. Never throws.
export async function postAuditComment(issueKey, adf, deps = {}) {
  const key = String(issueKey || '').trim().toUpperCase();
  const signature = typeof deps.signature === 'string' ? deps.signature : '';
  const store = deps.store || kvs;
  const postFn = typeof deps.postFn === 'function' ? deps.postFn : defaultPostFn;
  if (!key || !adf) return { ok: false, error: 'missing issue key or comment body' };
  try {
    if (signature) {
      const last = await store.get(auditLastKey(key));
      if (last && last.signature === signature) return { ok: true, skipped: true };
    }
  } catch {
    // Dedupe read failure: post anyway (a duplicate comment is a
    // cosmetic cost; a missing audit comment is a lost record).
  }
  let posted;
  try {
    posted = await postFn(key, adf);
  } catch (e) {
    return { ok: false, error: String(e?.message || e).slice(0, 160) };
  }
  try {
    if (signature) {
      await store.set(auditLastKey(key), { signature, commentId: posted?.id ?? null, postedAt: Date.now() });
    }
  } catch {
    // The comment is posted; only the dedupe marker is lost.
  }
  return { ok: true, id: posted?.id ?? null };
}

// Pending audit comments (fix round 16 — the 25 s validator timeout).
//
// Round 15 posted the audit comment synchronously inside the validator,
// AWAITED before the verdict was returned. Live 4 Dec 2026 19:11 WIB:
// every transition that owed a comment timed out at Forge's 25.00 s
// limit (7/7 on SHIP, 2/2 Note on SBOX) — the `ship-gate-decision`
// line WAS logged but NO `ship-audit-comment-*` line ever appeared,
// while the comment itself DID land on the issue: the function died
// inside the awaited post, after the POST reached Jira. The allow path
// (no comment) kept working. So the verdict must never wait for the
// post again.
//
// The new shape, since fix round 17 (fix round 16 had TWO layers —
// a fire-and-forget attempt in the validator plus the trigger — and
// the floating attempt is what caused the duplicates: the Forge
// runtime froze it after the POST but before the dedupe write, so
// the trigger re-posted the same pending record, and each posted
// comment re-entered the trigger for a third copy):
//   1. The validator returns the verdict FIRST and ONLY saves a small
//      pending record in KVS (audit-pending:<ISSUE>) before
//      returning. It never posts. The record's issue key is also
//      registered (audit-pending-registry) so the five-minute sweeper can
//      find it — KVS has no key listing.
//   2. flushPendingAudit is the SOLE poster (claim-by-delete, claim
//      fencing, post-verification — see below). It is invoked from
//      THREE places, all outside the validator's 25 s budget: the
//      drift trigger (src/trigger.js), any readiness READ of the issue
//      (src/jira.js collectReadiness — panel, reviewer status, Rovo,
//      MCP), and the five-minute sweeper (src/sweeper.js). A successful
//      transition (note / reviewer-approved) always fires
//      updated:issue, so its comment lands within the platform's
//      delivery delay (up to ~3 min). A refused transition (block)
//      fires no event — before fix round 18 its comment hung until
//      the next touch of the issue (proven live 4 Dec 2026: 13m08s),
//      because the panel loads at 13:28 and 13:33 never flushed it.
//      Since round 18 the comment lands on the next READ of the issue
//      (seconds, when the user is looking at it) or on the next
//      sweeper tick (at most ~5 min) — whichever comes first. The
//      refusal itself is already in the Forge log
//      (`ship-gate-decision`) and the last-run marker.
// A pending record is cleared by the validator whenever the latest
// decision for the issue is NOT comment-worthy (allow / warn / off /
// fail-open), so a stale "block" comment can never land after the
// ship already sailed through.

export const PENDING_AUDIT_MAX_AGE_MS = 15 * 60 * 1000;
export const PENDING_AUDIT_MAX_ATTEMPTS = 3;

export const auditPendingKey = (issueKey) =>
  `audit-pending:${String(issueKey || '').trim().toUpperCase()}`;

// The decisions that owe an audit comment on the epic. Anything else
// (allow / warn / off / fail-open) owes none.
export const COMMENT_DECISIONS = ['note', 'block', 'reviewer-approved'];

// Pure: build the pending-audit record for one gate decision, or null
// when the decision owes no comment. The record carries everything
// the drift trigger needs to rebuild the comment later — the validator
// has already returned by then, so nothing may be left behind.
export function buildPendingAudit({ issueKey, mode, decision, score, band, blockers, overrideReason, approval, signature, createdAt }) {
  if (!COMMENT_DECISIONS.includes(decision)) return null;
  const key = String(issueKey || '').trim().toUpperCase();
  if (!key) return null;
  const keys = [...new Set((Array.isArray(blockers) ? blockers : []).map((k) => String(k || '').trim().toUpperCase()).filter(Boolean))];
  // Fix round 21: the signature carries this decision's creation time
  // (see auditSignature) so a later identical decision is not skipped
  // as a duplicate of this one. A caller-passed signature is kept as
  // given — the validator (the only caller) passes one built with the
  // same createdAt.
  const created = typeof createdAt === 'number' ? createdAt : Date.now();
  const sig = typeof signature === 'string' ? signature : auditSignature({ issueKey: key, mode, decision, blockers: keys, approval, createdAt: created });
  return {
    issueKey: key,
    mode: mode || '',
    decision,
    score: typeof score === 'number' ? score : null,
    band: typeof band === 'string' ? band : null,
    blockers: keys,
    overrideReason: typeof overrideReason === 'string' && overrideReason.trim() ? overrideReason.trim() : null,
    approval: approval || null,
    signature: sig,
    createdAt: created,
    attempts: 0,
  };
}

// Best-effort KVS helpers for the pending record. Never throw.
export async function savePendingAudit(record, store = kvs) {
  try {
    if (!record || !record.issueKey) return false;
    await store.set(auditPendingKey(record.issueKey), record);
    // Fix round 18 — the five-minute sweeper (src/sweeper.js) needs to FIND
    // pending audits, and KVS has no key listing: the issue key is
    // registered here (best-effort) and removed by the sweeper once the
    // record is consumed. A lost registry entry only loses the sweep —
    // the drift trigger and readiness reads still flush the record.
    await addToPendingRegistry(record.issueKey, store);
    return true;
  } catch {
    return false;
  }
}

export async function readPendingAudit(issueKey, store = kvs) {
  try {
    const v = await store.get(auditPendingKey(issueKey));
    if (v == null || typeof v !== 'object') return null;
    return v;
  } catch {
    return null;
  }
}

export async function clearPendingAudit(issueKey, store = kvs) {
  try {
    if (typeof store.delete === 'function') await store.delete(auditPendingKey(issueKey));
    return true;
  } catch {
    return false;
  }
}

// Pending-audit registry (fix round 18) — the five-minute sweeper's work
// list. KVS has no key listing, so the issue keys that owe a comment
// are kept in ONE registry record (a JSON array under a single key).
// All helpers are best-effort and never throw: a registry failure must
// never lose the pending record itself, and a stale entry is cleaned by
// the sweeper (it flushes the key, finds nothing pending, and drops
// it). Read-modify-write races can drop an add when two validators
// save concurrently — the consequence is only a missed sweep for that
// one decision; the drift trigger and readiness reads still flush it.
export const auditPendingRegistryKey = 'audit-pending-registry';

export async function readPendingRegistry(store = kvs) {
  try {
    const v = await store.get(auditPendingRegistryKey);
    if (!Array.isArray(v)) return [];
    return [...new Set(v.map((k) => String(k || '').trim().toUpperCase()).filter(Boolean))];
  } catch {
    return [];
  }
}

export async function addToPendingRegistry(issueKey, store = kvs) {
  const key = String(issueKey || '').trim().toUpperCase();
  if (!key) return false;
  try {
    const keys = await readPendingRegistry(store);
    if (keys.includes(key)) return true;
    await store.set(auditPendingRegistryKey, [...keys, key]);
    return true;
  } catch {
    return false;
  }
}

export async function removeFromPendingRegistry(issueKey, store = kvs) {
  const key = String(issueKey || '').trim().toUpperCase();
  if (!key) return false;
  try {
    const keys = await readPendingRegistry(store);
    if (!keys.includes(key)) return true;
    await store.set(auditPendingRegistryKey, keys.filter((k) => k !== key));
    return true;
  } catch {
    return false;
  }
}

const auditLog = (event, data) => console.log(JSON.stringify({ shipcheck: event, ...data }));

// Fix round 17 — exactly one audit comment per decision.
//
// Round 16 proved the timeout fixed (verdict in 626 ms / 1.316 ms
// live, 4 Dec 2026 19:56 WIB) but the live re-test found a NEW defect:
// every decision posted its audit comment 2-3 times (block 2x,
// reviewer-approved 2x, note 3x). Root cause, from the shape of the
// evidence (Forge logs show exactly ONE ship-gate-decision per
// transition, so the duplication is all on the async posting path):
//   1. The validator's fire-and-forget flush ran AFTER the verdict
//      returned. The Forge runtime freezes such a floating attempt at
//      any await — in practice it usually managed the comment POST
//      (first await) and died BEFORE the dedupe write (audit-last)
//      and the pending clear. Comment #1 landed with NO dedupe marker
//      and the pending record still present.
//   2. The drift trigger then flushed the same pending record
//      (updated:issue for successful transitions; next touch for a
//      block) — its dedupe check found no marker, so it posted #2.
//   3. Each posted comment fires commented:issue, re-entering the
//      trigger; an invocation arriving before the previous flush's
//      clear landed posted #3.
// The dedupe-by-signature could never work: the marker is written
// only AFTER a successful post, and the first poster usually died
// before writing it.
//
// The fix, three layers, all inside flushPendingAudit — now the SOLE
// poster (the validator no longer fires a floating attempt, see
// src/validator.js; the trigger is the only caller):
//   1. CLAIM BY DELETE: the pending record is deleted BEFORE any post
//      attempt. A later flush (re-entry, duplicate delivery) reads
//      'none' and is a no-op. A failed post re-saves the record with
//      attempts+1, so retries still work.
//   2. CLAIM FENCING: after deleting, the flush writes a claim marker
//      (audit-claim:<ISSUE>, unique claimId) and reads it back; it
//      posts only if the stored claimId is its own. Two flushes that
//      both read the pending record before either deleted it are
//      decided by the claim — last writer wins, the loser aborts. A
//      claim failure (KVS error) fails OPEN: the post still goes
//      ahead, because a lost claim must never lose an audit comment.
//   3. POST VERIFICATION + SELF-DELETE: after posting, the flush
//      waits a short grace (default 1.5 s — long enough for a rival
//      flush's dedupe write to land) and re-reads the dedupe marker.
//      If it already holds this signature with a DIFFERENT commentId,
//      a rival posted the same decision first — this comment is the
//      duplicate, so it is deleted via REST and the marker is left
//      alone. If the marker holds this comment's id (or is absent),
//      the comment stands. The delete is best-effort: a 403 only
//      logs, never throws, never affects the verdict.
//
// Residual, documented: a flush frozen in the ~1 s window between its
// post and its dedupe write leaves no marker — but the pending record
// is already deleted, so no re-post can happen; only a later
// IDENTICAL decision (same signature, a genuine re-attempt) could
// post a second comment, which the old dedupe would have suppressed.

export const auditClaimKey = (issueKey) =>
  `audit-claim:${String(issueKey || '').trim().toUpperCase()}`;

// Grace before the post-verification re-read (ms). A rival flush's
// post (~1 s) + dedupe write land inside this window.
export const CLAIM_GRACE_MS = 1500;

// Best-effort claim: write a unique marker and read it back. Returns
// { claimed: true, claimId } when the stored marker is ours,
// { claimed: false, claimId } when another flush overwrote it, and
// { claimed: true, claimId: null } when the store itself failed
// (fail-open — the post must still go ahead). Never throws.
export async function tryClaimAudit(issueKey, signature, store) {
  const key = String(issueKey || '').trim().toUpperCase();
  const claimId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    await store.set(auditClaimKey(key), { signature, claimId, claimedAt: Date.now() });
  } catch {
    return { claimed: true, claimId: null };
  }
  try {
    const stored = await store.get(auditClaimKey(key));
    if (stored && typeof stored === 'object' && stored.claimId && stored.claimId !== claimId) {
      return { claimed: false, claimId };
    }
    return { claimed: true, claimId };
  } catch {
    return { claimed: true, claimId };
  }
}

export async function clearClaimAudit(issueKey, store = kvs) {
  try {
    if (typeof store.delete === 'function') await store.delete(auditClaimKey(issueKey));
    return true;
  } catch {
    return false;
  }
}

// Default deleter: DELETE the app's own comment via Jira REST. Returns
// true on 2xx; throws otherwise (the caller converts it to a log line).
async function defaultDeleteFn(issueKey, commentId) {
  const res = await api
    .asApp()
    .requestJira(assumeTrustedRoute(`/rest/api/3/issue/${encodeURIComponent(issueKey)}/comment/${encodeURIComponent(commentId)}`), {
      method: 'DELETE',
    });
  if (!res.ok) throw new Error(`comment DELETE ${res.status}`);
  return true;
}

// Post one pending audit comment — the single place that does it, used
// by the drift trigger, by readiness reads (src/jira.js) and by the
// five-minute sweeper (src/sweeper.js) since fix round 18; the validator's
// fire-and-forget attempt is gone since round 17 (it froze mid-flight
// and caused the duplicate comments). `deps` carries an optional prebuilt `record`, a
// `store`, an injectable `postFn` (tests), a `log` fn, a `now` clock, an
// injectable `sleep` (tests) and an injectable `deleteFn` (tests).
// Returns { ok, outcome } with outcome 'posted' | 'skipped' |
// 'failed' | 'stale' | 'none' | 'duplicate-removed'. Never throws.
// The outcome is always logged with the documented event names —
// 'none' (nothing pending) stays silent, so the drift trigger does not
// spam the logs on every issue event.
export async function flushPendingAudit(issueKey, deps = {}) {
  const key = String(issueKey || '').trim().toUpperCase();
  const store = deps.store || kvs;
  const logFn = typeof deps.log === 'function' ? deps.log : auditLog;
  const nowMs = typeof deps.now === 'function' ? deps.now() : Date.now();
  const sleepFn = typeof deps.sleep === 'function' ? deps.sleep : (ms) => new Promise((r) => setTimeout(r, ms));
  const deleteFn = typeof deps.deleteFn === 'function' ? deps.deleteFn : defaultDeleteFn;
  if (!key) return { ok: false, outcome: 'none' };
  let record = deps.record || null;
  try {
    if (!record) record = await readPendingAudit(key, store);
  } catch {
    record = null;
  }
  if (!record || typeof record !== 'object') return { ok: true, outcome: 'none' };
  if (typeof record.createdAt === 'number' && nowMs - record.createdAt > PENDING_AUDIT_MAX_AGE_MS) {
    await clearPendingAudit(key, store);
    logFn('ship-audit-comment-skipped', { issueKey: key, decision: record.decision || null, reason: 'stale-pending' });
    return { ok: true, outcome: 'stale' };
  }
  const signature = typeof record.signature === 'string' ? record.signature : auditSignature(record);
  // Fix round 17, layer 1 — CLAIM BY DELETE: the pending record is
  // removed BEFORE any post attempt, so a concurrent or later flush
  // (trigger re-entry, duplicate delivery) reads 'none' and cannot
  // re-post this decision. A failed post re-saves the record below.
  await clearPendingAudit(key, store);
  // Layer 2 — CLAIM FENCING: two flushes that both read the record
  // before either deleted it are decided by the claim marker.
  const claim = await tryClaimAudit(key, signature, store);
  if (!claim.claimed) {
    logFn('ship-audit-comment-skipped', { issueKey: key, decision: record.decision || null, reason: 'lost-claim' });
    return { ok: true, outcome: 'skipped' };
  }
  let posted;
  try {
    posted = await postAuditComment(key, buildAuditComment(record), {
      signature,
      store,
      ...(typeof deps.postFn === 'function' ? { postFn: deps.postFn } : {}),
    });
  } catch (e) {
    posted = { ok: false, error: String(e?.message || e).slice(0, 160) };
  }
  if (posted.ok && posted.skipped) {
    await clearClaimAudit(key, store);
    logFn('ship-audit-comment-skipped', { issueKey: key, decision: record.decision || null, reason: 'duplicate' });
    return { ok: true, outcome: 'skipped' };
  }
  if (posted.ok) {
    // Layer 3 — POST VERIFICATION: a rival flush may have posted the
    // same decision and written the dedupe marker while this post was
    // in flight. After a short grace, re-read the marker: if it holds
    // this signature with a DIFFERENT comment id, this comment is the
    // duplicate — delete it (best-effort) and leave the marker alone.
    try {
      await sleepFn(CLAIM_GRACE_MS);
    } catch {
      // A broken sleep never blocks verification.
    }
    let marker = null;
    try {
      marker = await store.get(auditLastKey(key));
    } catch {
      marker = null;
    }
    if (
      posted.id &&
      marker &&
      typeof marker === 'object' &&
      marker.signature === signature &&
      marker.commentId &&
      marker.commentId !== posted.id
    ) {
      let removed = false;
      try {
        removed = (await deleteFn(key, posted.id)) === true;
      } catch {
        removed = false;
      }
      await clearClaimAudit(key, store);
      if (removed) {
        logFn('ship-audit-comment-duplicate-removed', { issueKey: key, decision: record.decision || null, commentId: posted.id ?? null });
        return { ok: true, outcome: 'duplicate-removed', id: posted.id ?? null };
      }
      logFn('ship-audit-comment-duplicate-remove-failed', { issueKey: key, decision: record.decision || null, commentId: posted.id ?? null });
      return { ok: true, outcome: 'posted', id: posted.id ?? null };
    }
    await clearClaimAudit(key, store);
    logFn('ship-audit-comment-posted', { issueKey: key, decision: record.decision || null, ...(posted.id ? { commentId: posted.id } : {}) });
    return { ok: true, outcome: 'posted', id: posted.id ?? null };
  }
  const attempts = (typeof record.attempts === 'number' ? record.attempts : 0) + 1;
  await clearClaimAudit(key, store);
  if (attempts >= PENDING_AUDIT_MAX_ATTEMPTS) {
    logFn('ship-audit-comment-failed', { issueKey: key, decision: record.decision || null, error: posted.error || 'post failed', reason: 'retry-exhausted' });
  } else {
    try {
      await savePendingAudit({ ...record, attempts }, store);
    } catch {
      // The retry count is lost; the record stays for the next event.
    }
    logFn('ship-audit-comment-failed', { issueKey: key, decision: record.decision || null, error: posted.error || 'post failed', attempts });
  }
  return { ok: false, outcome: 'failed', error: posted.error || 'post failed', attempts };
}
