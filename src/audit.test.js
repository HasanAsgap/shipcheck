// Unit tests for the automatic audit comment (src/audit.js) — run with
// `npm test` (node:test, no deps). The Jira POST is replaced by a stub;
// the real poster is exercised only after deploy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  auditLastKey,
  auditCommentLines,
  buildAuditComment,
  auditSignature,
  postAuditComment,
  auditPendingKey,
  buildPendingAudit,
  savePendingAudit,
  readPendingAudit,
  clearPendingAudit,
  flushPendingAudit,
  PENDING_AUDIT_MAX_AGE_MS,
  PENDING_AUDIT_MAX_ATTEMPTS,
} from './audit.js';

const store = () => {
  const map = new Map();
  return {
    map,
    get: async (k) => (map.has(k) ? map.get(k) : null),
    set: async (k, v) => { map.set(k, v); },
    delete: async (k) => { map.delete(k); },
  };
};
const brokenStore = {
  get: async () => { throw new Error('kvs down'); },
  set: async () => { throw new Error('kvs down'); },
  delete: async () => { throw new Error('kvs down'); },
};

const base = (over = {}) => ({
  issueKey: 'SHIP-1',
  mode: 'note',
  decision: 'note',
  score: 49,
  band: 'Not ready',
  blockers: ['SHIP-5'],
  overrideReason: 'Hotfix for the checkout outage',
  ...over,
});

test('auditLastKey namespaces the dedupe marker per issue', () => {
  assert.equal(auditLastKey('ship-1'), 'audit-last:SHIP-1');
  assert.notEqual(auditLastKey('SHIP-1'), auditLastKey('SHIP-2'));
});

test('buildAuditComment: note decision carries score, keys, reason — never a summary', () => {
  const adf = buildAuditComment(base());
  assert.equal(adf.type, 'doc');
  assert.equal(adf.version, 1);
  const text = adf.content.map((p) => p.content[0].text).join('\n');
  assert.match(text, /SHIP-1: gate decision "note" \(mode note\)/);
  assert.match(text, /Score 49 \(Not ready\)/);
  assert.match(text, /Open critical blockers: SHIP-5\./);
  assert.match(text, /Override reason: Hotfix for the checkout outage\./);
  assert.match(text, /Audit trail only/);
  // The anti-leak rule: a blocker summary must never appear in the
  // comment — keys only.
  assert.doesNotMatch(text, /Payment provider sandbox down/);
  for (const p of adf.content) {
    assert.equal(p.type, 'paragraph');
    assert.equal(p.content[0].type, 'text');
  }
});

test('buildAuditComment: block decision without a score omits the score line', () => {
  const adf = buildAuditComment(base({ decision: 'block', mode: 'block', score: null, band: null, overrideReason: '' }));
  const text = adf.content.map((p) => p.content[0].text).join('\n');
  assert.match(text, /gate decision "block" \(mode block\)/);
  assert.doesNotMatch(text, /Score /);
  assert.doesNotMatch(text, /Override reason/);
});

test('buildAuditComment: reviewer-approved names the approver + score at approval', () => {
  const adf = buildAuditComment(
    base({
      decision: 'reviewer-approved',
      mode: 'block',
      overrideReason: '',
      approval: { reviewerAccountId: '712020:reviewer-1', reviewerName: 'Second Reviewer', score: 64, approvedAt: 1796380000000 },
    }),
  );
  const text = adf.content.map((p) => p.content[0].text).join('\n');
  assert.match(text, /gate decision "reviewer-approved"/);
  assert.match(text, /Second-person approval: Second Reviewer at 2026-12-04T.*Z, score at approval 64\./);
});

test('buildAuditComment: no blockers reads as an explicit all-clear', () => {
  const adf = buildAuditComment(base({ blockers: [] }));
  const text = adf.content.map((p) => p.content[0].text).join('\n');
  assert.match(text, /No open critical blockers\./);
});

test('auditSignature: same decision signs the same; any change re-signs', () => {
  const a = auditSignature(base());
  assert.equal(auditSignature(base()), a);
  assert.notEqual(auditSignature(base({ blockers: ['SHIP-5', 'SHIP-6'] })), a);
  assert.notEqual(auditSignature(base({ decision: 'block' })), a);
  assert.notEqual(auditSignature(base({ issueKey: 'SHIP-2' })), a);
  assert.notEqual(
    auditSignature(base({ approval: { reviewerAccountId: 'x', approvedAt: 1 } })),
    auditSignature(base({ approval: { reviewerAccountId: 'x', approvedAt: 2 } })),
  );
});

test('postAuditComment: posts once, then skips the identical retry', async () => {
  const s = store();
  const calls = [];
  const postFn = async (key, adf) => {
    calls.push({ key, adf });
    return { id: '10001' };
  };
  const adf = buildAuditComment(base());
  const sig = auditSignature(base());
  const first = await postAuditComment('SHIP-1', adf, { signature: sig, store: s, postFn });
  assert.equal(first.ok, true);
  assert.equal(first.id, '10001');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].key, 'SHIP-1');
  assert.equal((await s.get(auditLastKey('SHIP-1'))).signature, sig);
  // Same signature again: skipped, no second POST.
  const second = await postAuditComment('SHIP-1', adf, { signature: sig, store: s, postFn });
  assert.equal(second.ok, true);
  assert.equal(second.skipped, true);
  assert.equal(calls.length, 1);
  // A changed situation (new blocker) posts again.
  const third = await postAuditComment('SHIP-1', adf, {
    signature: auditSignature(base({ blockers: ['SHIP-5', 'SHIP-6'] })),
    store: s,
    postFn,
  });
  assert.equal(third.ok, true);
  assert.equal(third.skipped, undefined);
  assert.equal(calls.length, 2);
});

test('postAuditComment: a failed POST returns ok:false and never throws', async () => {
  const s = store();
  const failing = async () => { throw new Error('comment POST 403'); };
  const r = await postAuditComment('SHIP-1', buildAuditComment(base()), { signature: 'x', store: s, postFn: failing });
  assert.equal(r.ok, false);
  assert.match(r.error, /403/);
  // Nothing was recorded as posted.
  assert.equal(await s.get(auditLastKey('SHIP-1')), null);
});

test('postAuditComment: a broken dedupe store still posts (a duplicate is cheaper than a lost record)', async () => {
  let calls = 0;
  const postFn = async () => { calls += 1; return { id: '10002' }; };
  const r = await postAuditComment('SHIP-1', buildAuditComment(base()), { signature: 'x', store: brokenStore, postFn });
  assert.equal(r.ok, true);
  assert.equal(calls, 1);
});

test('postAuditComment: missing key or body is rejected, never posted', async () => {
  let calls = 0;
  const postFn = async () => { calls += 1; return { id: '1' }; };
  assert.equal((await postAuditComment('', buildAuditComment(base()), { postFn })).ok, false);
  assert.equal((await postAuditComment('SHIP-1', null, { postFn })).ok, false);
  assert.equal(calls, 0);
});

// --- Pending audit comments (fix round 16: the 25 s timeout) ----------

test('auditPendingKey namespaces the pending record per issue', () => {
  assert.equal(auditPendingKey('ship-1'), 'audit-pending:SHIP-1');
  assert.notEqual(auditPendingKey('SHIP-1'), auditPendingKey('SHIP-2'));
  assert.notEqual(auditPendingKey('SHIP-1'), auditLastKey('SHIP-1'));
});

test('buildPendingAudit: only note / block / reviewer-approved owe a comment', () => {
  for (const decision of ['allow', 'warn', 'off', 'fail-open']) {
    assert.equal(buildPendingAudit({ ...base(), decision }), null);
  }
  for (const decision of ['note', 'block', 'reviewer-approved']) {
    const r = buildPendingAudit({ ...base(), decision });
    assert.equal(r.decision, decision);
    assert.equal(r.issueKey, 'SHIP-1');
    assert.equal(r.attempts, 0);
  }
  assert.equal(buildPendingAudit({ ...base(), decision: 'note', issueKey: '' }), null);
});

test('buildPendingAudit: carries everything the trigger needs to rebuild the comment', () => {
  const r = buildPendingAudit({ ...base(), decision: 'note', createdAt: 1796380000000 });
  assert.equal(r.mode, 'note');
  assert.equal(r.score, 49);
  assert.equal(r.band, 'Not ready');
  assert.deepEqual(r.blockers, ['SHIP-5']);
  assert.equal(r.overrideReason, 'Hotfix for the checkout outage');
  assert.equal(r.createdAt, 1796380000000);
  assert.equal(r.signature, auditSignature(base()));
  // The rebuilt comment from the record is identical to the original.
  const text = buildAuditComment(r).content.map((p) => p.content[0].text).join('\n');
  assert.match(text, /gate decision "note" \(mode note\)/);
  assert.match(text, /Score 49 \(Not ready\)/);
  assert.match(text, /Override reason: Hotfix for the checkout outage\./);
});

test('save/read/clear pending: round-trip, and a broken store never throws', async () => {
  const s = store();
  const record = buildPendingAudit({ ...base(), decision: 'block' });
  assert.equal(await savePendingAudit(record, s), true);
  assert.deepEqual(await readPendingAudit('SHIP-1', s), record);
  assert.equal(await clearPendingAudit('SHIP-1', s), true);
  assert.equal(await readPendingAudit('SHIP-1', s), null);
  assert.equal(await savePendingAudit(null, s), false);
  assert.equal(await savePendingAudit(record, brokenStore), false);
  assert.equal(await readPendingAudit('SHIP-1', brokenStore), null);
  assert.equal(await clearPendingAudit('SHIP-1', brokenStore), false);
});

const captureLog = () => {
  const lines = [];
  return { lines, log: (event, data) => { lines.push({ event, ...data }); } };
};

test('flushPendingAudit: posts the pending comment, clears it, logs posted', async () => {
  const s = store();
  const calls = [];
  const postFn = async (key, adf) => { calls.push(key); return { id: '10003' }; };
  const { lines, log } = captureLog();
  await savePendingAudit(buildPendingAudit({ ...base(), decision: 'note' }), s);
  const r = await flushPendingAudit('SHIP-1', { store: s, postFn, log, now: () => 1796380000000 });
  assert.equal(r.ok, true);
  assert.equal(r.outcome, 'posted');
  assert.equal(r.id, '10003');
  assert.equal(calls.length, 1);
  assert.equal(await readPendingAudit('SHIP-1', s), null);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].event, 'ship-audit-comment-posted');
  assert.equal(lines[0].commentId, '10003');
  assert.equal(lines[0].decision, 'note');
});

test('flushPendingAudit: a duplicate signature is skipped, cleared, logged skipped', async () => {
  const s = store();
  let calls = 0;
  const postFn = async () => { calls += 1; return { id: '10004' }; };
  const { lines, log } = captureLog();
  const record = buildPendingAudit({ ...base(), decision: 'block' });
  await savePendingAudit(record, s);
  // First flush posts.
  assert.equal((await flushPendingAudit('SHIP-1', { store: s, postFn, log })).outcome, 'posted');
  assert.equal(calls, 1);
  // Same decision saved again (e.g. a retried transition): dedupe skips.
  await savePendingAudit(record, s);
  const second = await flushPendingAudit('SHIP-1', { store: s, postFn, log });
  assert.equal(second.outcome, 'skipped');
  assert.equal(calls, 1);
  assert.equal(await readPendingAudit('SHIP-1', s), null);
  assert.equal(lines[1].event, 'ship-audit-comment-skipped');
  assert.equal(lines[1].reason, 'duplicate');
});

test('flushPendingAudit: a failed post is logged failed, kept for retry, attempts bumped', async () => {
  const s = store();
  const failing = async () => { throw new Error('comment POST 403'); };
  const { lines, log } = captureLog();
  await savePendingAudit(buildPendingAudit({ ...base(), decision: 'note' }), s);
  const r = await flushPendingAudit('SHIP-1', { store: s, postFn: failing, log });
  assert.equal(r.ok, false);
  assert.equal(r.outcome, 'failed');
  assert.equal(r.attempts, 1);
  const kept = await readPendingAudit('SHIP-1', s);
  assert.equal(kept.attempts, 1);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].event, 'ship-audit-comment-failed');
  assert.match(lines[0].error, /403/);
});

test('flushPendingAudit: after max attempts the record is dropped, logged retry-exhausted', async () => {
  const s = store();
  const failing = async () => { throw new Error('comment POST 500'); };
  const { lines, log } = captureLog();
  const record = buildPendingAudit({ ...base(), decision: 'block' });
  record.attempts = PENDING_AUDIT_MAX_ATTEMPTS - 1;
  await savePendingAudit(record, s);
  const r = await flushPendingAudit('SHIP-1', { store: s, postFn: failing, log });
  assert.equal(r.outcome, 'failed');
  assert.equal(await readPendingAudit('SHIP-1', s), null);
  assert.equal(lines[0].event, 'ship-audit-comment-failed');
  assert.equal(lines[0].reason, 'retry-exhausted');
});

test('flushPendingAudit: a stale record is dropped without posting, logged skipped', async () => {
  const s = store();
  let calls = 0;
  const postFn = async () => { calls += 1; return { id: '1' }; };
  const { lines, log } = captureLog();
  const record = buildPendingAudit({ ...base(), decision: 'note', createdAt: 1000 });
  await savePendingAudit(record, s);
  const r = await flushPendingAudit('SHIP-1', { store: s, postFn, log, now: () => 1000 + PENDING_AUDIT_MAX_AGE_MS + 1 });
  assert.equal(r.outcome, 'stale');
  assert.equal(calls, 0);
  assert.equal(await readPendingAudit('SHIP-1', s), null);
  assert.equal(lines[0].event, 'ship-audit-comment-skipped');
  assert.equal(lines[0].reason, 'stale-pending');
});

test('flushPendingAudit: nothing pending is a silent no-op', async () => {
  const s = store();
  let calls = 0;
  const postFn = async () => { calls += 1; return { id: '1' }; };
  const { lines, log } = captureLog();
  const r = await flushPendingAudit('SHIP-1', { store: s, postFn, log });
  assert.equal(r.ok, true);
  assert.equal(r.outcome, 'none');
  assert.equal(calls, 0);
  assert.equal(lines.length, 0);
});

test('flushPendingAudit: a prebuilt record posts without a store re-read', async () => {
  const s = store();
  let calls = 0;
  const postFn = async () => { calls += 1; return { id: '10005' }; };
  const { lines, log } = captureLog();
  const record = buildPendingAudit({ ...base(), decision: 'reviewer-approved', approval: { reviewerAccountId: 'x', reviewerName: 'Second', approvedAt: 1796380000000, score: 64 } });
  const r = await flushPendingAudit('SHIP-1', { record, store: s, postFn, log });
  assert.equal(r.outcome, 'posted');
  assert.equal(calls, 1);
  assert.equal(lines[0].event, 'ship-audit-comment-posted');
});
