import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePrSignalsFromRemoteLinks } from './prs.js';

test('parses GitHub / Bitbucket / GitLab PR URLs', () => {
  const links = [
    { object: { url: 'https://github.com/HasanAsgap/shipcheck/pull/1', title: 'Fix round 3 (docs)' } },
    { object: { url: 'https://bitbucket.org/team/repo/pull-requests/7' } },
    { object: { url: 'https://gitlab.com/group/proj/-/merge_requests/42' } },
  ];
  const out = parsePrSignalsFromRemoteLinks(links);
  assert.equal(out.length, 3);
  assert.equal(out[0].id, 'remote-link:https://github.com/HasanAsgap/shipcheck/pull/1');
  assert.equal(out[0].title, 'Fix round 3 (docs)');
  assert.equal(out[1].title, 'PR #7 (team/repo)');
  assert.equal(out[2].title, 'MR !42 (group/proj)');
  for (const pr of out) {
    // Honesty rule: a parsed link proves the PR exists, nothing about review state.
    assert.equal(pr.state, 'UNKNOWN');
    assert.equal(pr.approved, false);
    assert.equal(pr.checksFailed, false);
    assert.equal(pr.source, 'remote-link');
  }
});

test('ignores non-PR URLs, duplicates and junk', () => {
  const links = [
    { object: { url: 'https://github.com/HasanAsgap/shipcheck' } }, // repo, not a PR
    { object: { url: 'https://example.com/something' } },
    { object: { url: 'https://github.com/HasanAsgap/shipcheck/pull/2' } },
    { object: { url: 'https://github.com/HasanAsgap/shipcheck/pull/2' } }, // duplicate
    { object: {} },
    null,
  ];
  const out = parsePrSignalsFromRemoteLinks(links);
  assert.equal(out.length, 1);
  assert.equal(out[0].title, 'PR #2 (HasanAsgap/shipcheck)');
});

test('empty input yields empty output, never throws', () => {
  assert.deepEqual(parsePrSignalsFromRemoteLinks([]), []);
  assert.deepEqual(parsePrSignalsFromRemoteLinks(null), []);
  assert.deepEqual(parsePrSignalsFromRemoteLinks('junk'), []);
});
