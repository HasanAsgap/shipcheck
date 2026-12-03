// Unit tests for src/urls.js — run with `npm test` (node:test, no deps).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { issueUrl, issueBrowsePath, sameSitePath, evidenceNav } from './urls.js';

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

test('issueBrowsePath builds a relative /browse path for router.navigate', () => {
  assert.equal(issueBrowsePath('SHIP-5'), '/browse/SHIP-5');
  assert.equal(issueBrowsePath(' ship-5 '), '/browse/SHIP-5');
});

test('issueBrowsePath returns null without a usable key', () => {
  assert.equal(issueBrowsePath(null), null);
  assert.equal(issueBrowsePath(undefined), null);
  assert.equal(issueBrowsePath(''), null);
  assert.equal(issueBrowsePath('   '), null);
  assert.equal(issueBrowsePath(42), null);
});

test('sameSitePath keeps same-origin paths, rejects everything else', () => {
  const site = 'https://aldyfitry67.atlassian.net';
  assert.equal(sameSitePath(`${site}/browse/SHIP-5`, site), '/browse/SHIP-5');
  assert.equal(sameSitePath(`${site}/wiki/spaces/X/pages/1?x=2#y`, site), '/wiki/spaces/X/pages/1?x=2#y');
  assert.equal(sameSitePath('https://other.atlassian.net/browse/SHIP-5', site), null);
  assert.equal(sameSitePath('https://bitbucket.org/org/repo/pull-requests/9', site), null);
  assert.equal(sameSitePath('not-a-url', site), null);
  assert.equal(sameSitePath(`${site}/browse/SHIP-5`, 'not-a-url'), null);
  assert.equal(sameSitePath(null, site), null);
  assert.equal(sameSitePath(`${site}/browse/SHIP-5`, null), null);
});

test('evidenceNav classifies same-site links as paths, others as external', () => {
  const site = 'https://aldyfitry67.atlassian.net';
  assert.deepEqual(evidenceNav(`${site}/browse/SHIP-5`, site), { kind: 'path', path: '/browse/SHIP-5' });
  assert.deepEqual(evidenceNav(`${site}/wiki/spaces/X/pages/1`, site), { kind: 'path', path: '/wiki/spaces/X/pages/1' });
  assert.deepEqual(evidenceNav('https://bitbucket.org/org/repo/pull-requests/9', site), { kind: 'external', url: 'https://bitbucket.org/org/repo/pull-requests/9' });
  assert.equal(evidenceNav('not-a-url', site), null);
  assert.equal(evidenceNav(null, site), null);
  // No site context: a parseable absolute URL is external (router.open
  // prompts first) — it can only be proven same-site with a site URL.
  assert.deepEqual(evidenceNav(`${site}/browse/SHIP-5`, null), { kind: 'external', url: `${site}/browse/SHIP-5` });
});