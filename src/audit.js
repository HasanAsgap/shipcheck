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
export function auditSignature({ issueKey, mode, decision, blockers, approval }) {
  const key = String(issueKey || '').trim().toUpperCase();
  const keys = [...new Set((Array.isArray(blockers) ? blockers : []).map((k) => String(k || '').trim().toUpperCase()).filter(Boolean))].sort();
  const who = approval ? `${approval.reviewerAccountId || ''}@${approval.approvedAt || ''}` : '';
  return [key, mode || '', decision || '', keys.join(','), who].join('|');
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
// The new shape, two layers:
//   1. The validator returns the verdict FIRST, then fires ONE
//      fire-and-forget post attempt (flushPendingAudit below) that
//      must never delay or change the verdict. If the Forge runtime
//      freezes that attempt, layer 2 picks it up.
//   2. The validator ALSO saves a small pending record in KVS
//      (audit-pending:<ISSUE>) before returning. The drift trigger
//      (src/trigger.js) — which runs outside the validator's 25 s
//      budget — flushes the pending record on the next event for the
//      issue. Dedupe by signature (audit-last:<ISSUE>) means the
//      floating attempt and the trigger can never double-post, except
//      for a freeze between the POST and the dedupe write (cosmetic).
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
  return {
    issueKey: key,
    mode: mode || '',
    decision,
    score: typeof score === 'number' ? score : null,
    band: typeof band === 'string' ? band : null,
    blockers: keys,
    overrideReason: typeof overrideReason === 'string' && overrideReason.trim() ? overrideReason.trim() : null,
    approval: approval || null,
    signature: typeof signature === 'string' ? signature : auditSignature({ issueKey: key, mode, decision, blockers: keys, approval }),
    createdAt: typeof createdAt === 'number' ? createdAt : Date.now(),
    attempts: 0,
  };
}

// Best-effort KVS helpers for the pending record. Never throw.
export async function savePendingAudit(record, store = kvs) {
  try {
    if (!record || !record.issueKey) return false;
    await store.set(auditPendingKey(record.issueKey), record);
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

const auditLog = (event, data) => console.log(JSON.stringify({ shipcheck: event, ...data }));

// Post one pending audit comment — the single place that does it, used
// by the validator's fire-and-forget attempt AND by the drift trigger.
// `deps` carries an optional prebuilt `record` (validator path —
// avoids a re-read), a `store`, an injectable `postFn` (tests), a
// `log` fn and a `now` clock. Returns { ok, outcome } with outcome
// 'posted' | 'skipped' | 'failed' | 'stale' | 'none'. Never throws.
// The outcome is always logged with the documented event names —
// 'none' (nothing pending) stays silent, so the drift trigger does not
// spam the logs on every issue event.
export async function flushPendingAudit(issueKey, deps = {}) {
  const key = String(issueKey || '').trim().toUpperCase();
  const store = deps.store || kvs;
  const logFn = typeof deps.log === 'function' ? deps.log : auditLog;
  const nowMs = typeof deps.now === 'function' ? deps.now() : Date.now();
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
    await clearPendingAudit(key, store);
    logFn('ship-audit-comment-skipped', { issueKey: key, decision: record.decision || null, reason: 'duplicate' });
    return { ok: true, outcome: 'skipped' };
  }
  if (posted.ok) {
    await clearPendingAudit(key, store);
    logFn('ship-audit-comment-posted', { issueKey: key, decision: record.decision || null, ...(posted.id ? { commentId: posted.id } : {}) });
    return { ok: true, outcome: 'posted', id: posted.id ?? null };
  }
  const attempts = (typeof record.attempts === 'number' ? record.attempts : 0) + 1;
  if (attempts >= PENDING_AUDIT_MAX_ATTEMPTS) {
    await clearPendingAudit(key, store);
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
