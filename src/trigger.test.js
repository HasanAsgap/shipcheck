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
