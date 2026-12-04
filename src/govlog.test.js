// Unit tests for the governance event log (src/govlog.js, fix round
// 20) — run with `npm test` (node:test, no deps). The Forge KVS is
// replaced by a Map-backed stub; the real KVS is exercised only after
// deploy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GOVLOG_MAX_EVENTS,
  GOV_EVENT_KINDS,
  issueGovKey,
  projectGovKey,
  normalizeGovEvent,
  appendGovEvent,
  recordGovEvent,
  getGovEvents,
  synthesizeRequestEvents,
} from './govlog.js';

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

test('gov keys namespace per issue / project', () => {
  assert.equal(issueGovKey('ship-1'), 'gov-events:issue:SHIP-1');
  assert.equal(projectGovKey('ship'), 'gov-events:project:SHIP');
  assert.notEqual(issueGovKey('SHIP'), projectGovKey('SHIP'));
  assert.deepEqual(GOV_EVENT_KINDS, ['validator-decision', 'approval', 'mode-change', 'reason-change', 'reviewer-toggle', 'approval-requested', 'approval-request-resolved']);
});

test('normalizeGovEvent stamps now, keeps detail, drops nothing meaningful', () => {
  const e = normalizeGovEvent({ kind: 'validator-decision', issueKey: 'SHIP-1', decision: 'block', mode: 'block' });
  assert.equal(e.kind, 'validator-decision');
  assert.equal(e.issueKey, 'SHIP-1');
  assert.equal(e.decision, 'block');
  assert.equal(e.mode, 'block');
  assert.match(e.at, /^\d{4}-\d{2}-\d{2}T/);
});

test('normalizeGovEvent rejects a missing kind and repairs a bad timestamp', () => {
  assert.equal(normalizeGovEvent(null), null);
  assert.equal(normalizeGovEvent({}), null);
  assert.equal(normalizeGovEvent({ kind: '  ' }), null);
  const e = normalizeGovEvent({ kind: 'approval', at: 'not-a-date', reviewerName: 'Second' });
  assert.equal(e.kind, 'approval');
  assert.match(e.at, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(e.reviewerName, 'Second');
});

test('appendGovEvent trims to the cap, newest kept', () => {
  const events = [];
  for (let i = 0; i < GOVLOG_MAX_EVENTS + 5; i++) events.push({ at: `2026-12-05T00:${String(i).padStart(2, '0')}:00.000Z`, kind: 'mode-change', mode: 'warn' });
  const out = appendGovEvent([], events[0]);
  assert.equal(out.length, 1);
  const trimmed = events.reduce((acc, e) => appendGovEvent(acc, e), []);
  assert.equal(trimmed.length, GOVLOG_MAX_EVENTS);
  assert.equal(trimmed[trimmed.length - 1].at, events[events.length - 1].at);
});

test('recordGovEvent + getGovEvents round-trip per scope, never mixed', async () => {
  const s = store();
  assert.equal(await recordGovEvent('issue', 'SHIP-1', { kind: 'validator-decision', decision: 'block', mode: 'block' }, s), true);
  assert.equal(await recordGovEvent('issue', 'SHIP-1', { kind: 'approval', reviewerName: 'Second', score: 64 }, s), true);
  assert.equal(await recordGovEvent('project', 'SHIP', { kind: 'mode-change', mode: 'note' }, s), true);
  const issue = await getGovEvents('issue', 'SHIP-1', s);
  assert.equal(issue.length, 2);
  assert.equal(issue[0].kind, 'validator-decision');
  assert.equal(issue[1].reviewerName, 'Second');
  const project = await getGovEvents('project', 'SHIP', s);
  assert.equal(project.length, 1);
  assert.equal(project[0].mode, 'note');
  assert.deepEqual(await getGovEvents('issue', 'SHIP-2', s), []);
});

test('recordGovEvent never throws and refuses bad input / empty keys', async () => {
  const s = store();
  assert.equal(await recordGovEvent('issue', 'SHIP-1', null, s), false);
  assert.equal(await recordGovEvent('issue', 'SHIP-1', { decision: 'block' }, s), false);
  assert.equal(await recordGovEvent('issue', '  ', { kind: 'approval' }, s), false);
  assert.equal(await recordGovEvent('issue', 'SHIP-1', { kind: 'approval' }, brokenStore), false);
  assert.deepEqual(await getGovEvents('issue', 'SHIP-1', brokenStore), []);
  assert.deepEqual(await getGovEvents('issue', '', s), []);
});

// --- synthesizeRequestEvents (fix round 27) --------------------------
// The approval-requested gov event is logged by requestApproval, but
// the write lands in the MCP action's KVS partition — the panel reads
// a different KVS, so its timeline never showed it (live 5 Dec 2026
// on SBOX-35). The resolver synthesizes the event from the request
// record (read property-aware) when the log lacks one.

test('synthesizeRequestEvents adds the approval-requested event when the log lacks it, without mutating the input', () => {
  const events = [{ at: '2026-12-05T06:21:10.000Z', kind: 'reviewer-toggle', enabled: true }];
  const request = {
    issueKey: 'SBOX-35',
    reviewerAccountId: 'acct:reviewer-1',
    reviewerName: 'Rani Reviewer',
    requestedAt: 1764900000000,
    score: 65,
    band: 'At risk',
    status: 'pending',
  };
  const out = synthesizeRequestEvents(events, request);
  assert.equal(events.length, 1);
  assert.equal(out.length, 2);
  const added = out[1];
  assert.equal(added.kind, 'approval-requested');
  assert.equal(added.at, new Date(1764900000000).toISOString());
  assert.equal(added.reviewerAccountId, 'acct:reviewer-1');
  assert.equal(added.reviewerName, 'Rani Reviewer');
  assert.equal(added.score, 65);
  assert.equal(added.band, 'At risk');
  assert.equal(added.scope, 'issue');
  assert.equal(added.derived, true);
});

test('synthesizeRequestEvents does not duplicate an existing approval-requested event', () => {
  const events = [
    { at: '2026-12-05T06:21:10.000Z', kind: 'reviewer-toggle', enabled: true },
    { at: new Date(1764900000000).toISOString(), kind: 'approval-requested', reviewerAccountId: 'acct:reviewer-1', reviewerName: 'Rani Reviewer' },
  ];
  const request = { reviewerAccountId: 'acct:reviewer-1', requestedAt: 1764900000000, status: 'pending' };
  const out = synthesizeRequestEvents(events, request);
  assert.equal(out, events);
  assert.equal(out.length, 2);
});

test('synthesizeRequestEvents returns the input unchanged for a null request', () => {
  const events = [{ at: '2026-12-05T06:21:10.000Z', kind: 'reviewer-toggle', enabled: true }];
  assert.equal(synthesizeRequestEvents(events, null), events);
  assert.equal(synthesizeRequestEvents(events, undefined), events);
});

test('synthesizeRequestEvents still synthesizes for a resolved record — the request happened', () => {
  const events = [];
  const request = { reviewerAccountId: 'acct:reviewer-1', reviewerName: 'Rani Reviewer', requestedAt: 1764900000000, status: 'approved' };
  const out = synthesizeRequestEvents(events, request);
  assert.equal(out.length, 1);
  assert.equal(out[0].kind, 'approval-requested');
});
