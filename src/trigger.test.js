import test from 'node:test';
import assert from 'node:assert/strict';
import { handler, issueKeyFromEvent, issueIdsFromEvent } from './trigger.js';
import { auditPendingKey, buildPendingAudit, readPendingAudit } from './audit.js';

test('extracts the issue key from the trigger event', () => {
  assert.equal(issueKeyFromEvent({ issue: { key: 'SHIP-2' } }), 'SHIP-2');
  assert.equal(issueKeyFromEvent({ issueKey: 'ship-1' }), 'SHIP-1');
  assert.equal(issueKeyFromEvent({ key: 'ship-5' }), 'SHIP-5');
});

test('empty or junk events yield an empty key, never throw', () => {
  assert.equal(issueKeyFromEvent({}), '');
  assert.equal(issueKeyFromEvent(null), '');
  assert.equal(issueKeyFromEvent({ issue: {} }), '');
});

test('comment events (avi:jira:commented:issue) carry the same issue object', () => {
  // Verified against the Atlassian Forge events reference (4 Dec 2026):
  // the commented:issue payload has `issue` + `comment`, scope
  // read:jira-work — the same scope the updated:issue event needs.
  const event = {
    eventType: 'avi:jira:commented:issue',
    issue: { key: 'SHIP-1', id: '10000' },
    comment: { id: '10001', body: 'ShipCheck 49/100 Not ready' },
  };
  assert.equal(issueKeyFromEvent(event), 'SHIP-1');
});

test('issue-link events carry IDs, not keys — resolved by the handler', () => {
  // avi:jira:created:issuelink payload: { id, sourceIssueId,
  // destinationIssueId, ... } — no issue key. The extractor must not
  // mistake the link id for an issue key, and must return BOTH endpoint
  // IDs (the handler resolves each and re-scores both ends).
  assert.equal(issueKeyFromEvent({ eventType: 'avi:jira:created:issuelink', id: '10002', sourceIssueId: '10000', destinationIssueId: '10001' }), '');
  assert.deepEqual(
    issueIdsFromEvent({ eventType: 'avi:jira:created:issuelink', id: '10002', sourceIssueId: '10000', destinationIssueId: '10001' }),
    ['10000', '10001'],
  );
  assert.deepEqual(
    issueIdsFromEvent({ eventType: 'avi:jira:deleted:issuelink', id: '10002', sourceIssueId: '10000', destinationIssueId: '10000' }),
    ['10000'],
  );
  assert.deepEqual(issueIdsFromEvent({ eventType: 'avi:jira:updated:issue', issue: { key: 'SHIP-2' } }), []);
  assert.deepEqual(issueIdsFromEvent({}), []);
  assert.deepEqual(issueIdsFromEvent(null), []);
});

test('assigned events carry the same issue object as updated events', () => {
  // avi:jira:assigned:issue (round 6): the score depends on assignee load,
  // and the updated:issue event is not reliably delivered for assignments
  // unless the assigned event is subscribed too (Developer Community,
  // Jan 2026). Same payload shape, same key extraction.
  const event = { eventType: 'avi:jira:assigned:issue', issue: { key: 'SHIP-2', id: '10001' } };
  assert.equal(issueKeyFromEvent(event), 'SHIP-2');
});

// --- Handler: pending audit flush (fix round 16) -----------------------

const mapStore = () => {
  const m = new Map();
  return {
    map: m,
    get: async (k) => (m.has(k) ? m.get(k) : null),
    set: async (k, v) => { m.set(k, v); },
    delete: async (k) => { m.delete(k); },
  };
};

const captureLog = () => {
  const lines = [];
  return { lines, log: (event, data) => { lines.push({ event, ...data }); } };
};

test('handler: flushes a pending audit comment BEFORE re-scoring', async () => {
  const s = mapStore();
  const order = [];
  const postFn = async () => { order.push('post'); return { id: '20001' }; };
  const collect = async () => { order.push('collect'); return { ok: true, readiness: { score: 49 } }; };
  const { lines, log } = captureLog();
  await s.set(
    auditPendingKey('SHIP-1'),
    buildPendingAudit({ issueKey: 'SHIP-1', mode: 'note', decision: 'note', score: 49, band: 'Not ready', blockers: ['SHIP-5'], createdAt: Date.now() }),
  );
  await handler(
    { eventType: 'avi:jira:updated:issue', issue: { key: 'SHIP-1' } },
    { store: s, collectReadiness: collect, postFn, log },
  );
  assert.deepEqual(order, ['post', 'collect']);
  assert.equal(await readPendingAudit('SHIP-1', s), null);
  assert.ok(lines.some((l) => l.event === 'ship-audit-comment-posted'));
  assert.ok(lines.some((l) => l.event === 'drift-trigger-done' && l.score === 49));
});

test('handler: with nothing pending, only re-scores', async () => {
  const s = mapStore();
  let posts = 0;
  const postFn = async () => { posts += 1; return { id: '1' }; };
  let collected = null;
  const collect = async (key) => { collected = key; return { ok: true, readiness: { score: 89 } }; };
  const { lines, log } = captureLog();
  await handler(
    { eventType: 'avi:jira:updated:issue', issue: { key: 'SHIP-2' } },
    { store: s, collectReadiness: collect, postFn, log },
  );
  assert.equal(posts, 0);
  assert.equal(collected, 'SHIP-2');
  assert.ok(!lines.some((l) => String(l.event || '').startsWith('ship-audit-comment')));
});

test('handler: link events flush the pending record on both ends', async () => {
  const s = mapStore();
  const posted = [];
  const postFn = async (key) => { posted.push(key); return { id: '1' }; };
  const collected = [];
  const collect = async (key) => { collected.push(key); return { ok: true, readiness: { score: 50 } }; };
  const resolve = async (id) => (id === '10000' ? 'SHIP-1' : id === '10001' ? 'SHIP-5' : null);
  const { log } = captureLog();
  await s.set(
    auditPendingKey('SHIP-1'),
    buildPendingAudit({ issueKey: 'SHIP-1', mode: 'block', decision: 'block', blockers: ['SHIP-5'], createdAt: Date.now() }),
  );
  await handler(
    { eventType: 'avi:jira:created:issuelink', id: '10002', sourceIssueId: '10000', destinationIssueId: '10001' },
    { store: s, collectReadiness: collect, resolveIssueKey: resolve, postFn, log },
  );
  assert.deepEqual(posted, ['SHIP-1']);
  assert.deepEqual(collected, ['SHIP-1', 'SHIP-5']);
  assert.equal(await readPendingAudit('SHIP-1', s), null);
});
