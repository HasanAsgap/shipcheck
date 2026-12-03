import test from 'node:test';
import assert from 'node:assert/strict';
import { issueKeyFromEvent, issueIdsFromEvent } from './trigger.js';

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
