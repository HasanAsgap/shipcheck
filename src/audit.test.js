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
} from './audit.js';

const store = () => {
  const map = new Map();
  return {
    map,
    get: async (k) => (map.has(k) ? map.get(k) : null),
    set: async (k, v) => { map.set(k, v); },
  };
};
const brokenStore = {
  get: async () => { throw new Error('kvs down'); },
  set: async () => { throw new Error('kvs down'); },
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
