import test from 'node:test';
import assert from 'node:assert/strict';
import { issueKeyFromEvent } from './trigger.js';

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

test('issue-link events carry IDs, not keys — deliberately not handled', () => {
  // avi:jira:created:issuelink payload: { id, sourceIssueId,
  // destinationIssueId, ... } — no issue key. Resolving the key would need
  // an extra REST call per event, so the trigger does not subscribe to
  // issuelink events (see the manifest.yml comment). The extractor must not
  // mistake the link id for an issue key.
  assert.equal(issueKeyFromEvent({ eventType: 'avi:jira:created:issuelink', id: '10002', sourceIssueId: '10000', destinationIssueId: '10001' }), '');
});
