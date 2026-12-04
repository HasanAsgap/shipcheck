// Unit tests for the "Blocks" link-direction normalisation
// (src/links.js, fix round 13) — run with `npm test` (node:test, no deps).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockerLinkIssue, blockerLinks } from './links.js';

const blockedBy = (key) => ({
  type: { inward: 'is blocked by', outward: 'blocks', name: 'Blocks' },
  inwardIssue: { key, fields: { status: { name: 'To Do' } } },
});
const blocks = (key) => ({
  type: { inward: 'is blocked by', outward: 'blocks', name: 'Blocks' },
  outwardIssue: { key, fields: { status: { name: 'To Do' } } },
});
const relates = (key) => ({
  type: { inward: 'relates to', outward: 'relates to', name: 'Relates' },
  inwardIssue: { key, fields: { status: { name: 'To Do' } } },
});

test('blockerLinkIssue: inward "is blocked by" returns the inward issue', () => {
  const issue = blockerLinkIssue(blockedBy('SHIP-5'));
  assert.equal(issue.key, 'SHIP-5');
});

test('blockerLinkIssue: outward "blocks" returns the outward issue (reversed creation)', () => {
  // The same physical link, created from the bug side: on the epic it
  // looks like an outward "blocks" link. It must still count as a
  // blocker, or Block mode silently allows (proven live 4 Dec 2026 08:55).
  const issue = blockerLinkIssue(blocks('SHIP-5'));
  assert.equal(issue.key, 'SHIP-5');
});

test('blockerLinkIssue: other link types and malformed entries return null', () => {
  assert.equal(blockerLinkIssue(relates('SHIP-5')), null);
  assert.equal(blockerLinkIssue({ type: { inward: 'is blocked by' } }), null);
  assert.equal(blockerLinkIssue({ type: { outward: 'blocks' } }), null);
  assert.equal(blockerLinkIssue(null), null);
  assert.equal(blockerLinkIssue(undefined), null);
  assert.equal(blockerLinkIssue('SHIP-5'), null);
});

test('blockerLinks: collects both faces, skips the rest', () => {
  const json = { fields: { issuelinks: [blockedBy('SHIP-5'), blocks('SHIP-6'), relates('SHIP-7'), null] } };
  assert.deepEqual(
    blockerLinks(json).map(({ issue }) => issue.key),
    ['SHIP-5', 'SHIP-6'],
  );
  assert.deepEqual(blockerLinks({}), []);
  assert.deepEqual(blockerLinks({ fields: {} }), []);
});
