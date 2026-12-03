// Unit tests for src/urls.js — run with `npm test` (node:test, no deps).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { issueUrl } from './urls.js';

test('builds a browse URL from site URL + key', () => {
  assert.equal(
    issueUrl('https://aldyfitry67.atlassian.net', 'SHIP-40'),
    'https://aldyfitry67.atlassian.net/browse/SHIP-40',
  );
});

test('strips trailing slashes and normalises the key', () => {
  assert.equal(
    issueUrl('https://example.atlassian.net///', ' ship-40 '),
    'https://example.atlassian.net/browse/SHIP-40',
  );
});

test('returns null without a usable site URL or key', () => {
  assert.equal(issueUrl(null, 'SHIP-40'), null);
  assert.equal(issueUrl(undefined, 'SHIP-40'), null);
  assert.equal(issueUrl('', 'SHIP-40'), null);
  assert.equal(issueUrl('not-a-url', 'SHIP-40'), null);
  assert.equal(issueUrl('https://example.atlassian.net', ''), null);
  assert.equal(issueUrl('https://example.atlassian.net', '   '), null);
  assert.equal(issueUrl(123, 'SHIP-40'), null);
});
