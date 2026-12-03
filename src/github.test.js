import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGithubPrUrl, mapGithubPr, validatePat } from './github.js';

// PR #1 live shape (verified 4 Des 2026 via gh api — same JSON the REST
// API returns): state 'closed', merged true, no reviews, no check runs.
const PR1 = {
  number: 1,
  state: 'closed',
  merged: true,
  merged_at: '2026-12-03T13:43:08Z',
  title: 'Fix round 3 (docs): manifest cleanup, doc sync to live numbers + video v3, SKILL.md live example',
  html_url: 'https://github.com/HasanAsgap/shipcheck/pull/1',
  head: { sha: 'df410ba1bc86a5bbf7115a603da12b90317c8176' },
};

test('parseGithubPrUrl accepts PR URLs, rejects everything else', () => {
  assert.deepEqual(parseGithubPrUrl('https://github.com/HasanAsgap/shipcheck/pull/1'), {
    owner: 'HasanAsgap',
    repo: 'shipcheck',
    number: 1,
  });
  assert.deepEqual(parseGithubPrUrl('https://github.com/HasanAsgap/shipcheck/pull/14/files?x=1'), {
    owner: 'HasanAsgap',
    repo: 'shipcheck',
    number: 14,
  });
  assert.equal(parseGithubPrUrl('https://github.com/HasanAsgap/shipcheck/issues/3'), null);
  assert.equal(parseGithubPrUrl('https://bitbucket.org/x/y/pull-requests/1'), null);
  assert.equal(parseGithubPrUrl('https://github.com/HasanAsgap/shipcheck/pull/abc'), null);
  assert.equal(parseGithubPrUrl(''), null);
  assert.equal(parseGithubPrUrl(null), null);
});

test('mapGithubPr: merged PR #1 maps to MERGED, never deducted', () => {
  const mapped = mapGithubPr('HasanAsgap', 'shipcheck', PR1, [], []);
  assert.equal(mapped.id, 'github:HasanAsgap/shipcheck#1');
  assert.equal(mapped.state, 'MERGED');
  assert.equal(mapped.approved, false);
  assert.equal(mapped.checksFailed, false);
  assert.equal(mapped.url, 'https://github.com/HasanAsgap/shipcheck/pull/1');
  assert.equal(mapped.source, 'github-api');
});

test('mapGithubPr: open PR, latest deciding review wins', () => {
  const open = { number: 14, state: 'open', merged: false, title: 'Fix round 6', html_url: 'https://github.com/HasanAsgap/shipcheck/pull/14', head: { sha: 'abc' } };
  const reviews = [
    { state: 'APPROVED', submitted_at: '2026-12-04T10:00:00Z' },
    { state: 'COMMENTED', submitted_at: '2026-12-04T11:00:00Z' },
    { state: 'CHANGES_REQUESTED', submitted_at: '2026-12-04T12:00:00Z' },
  ];
  // Latest DECIDING review is CHANGES_REQUESTED — the COMMENTED review
  // after the approval must not change the verdict.
  assert.equal(mapGithubPr('HasanAsgap', 'shipcheck', open, reviews, []).approved, false);
  assert.equal(mapGithubPr('HasanAsgap', 'shipcheck', open, reviews, []).state, 'OPEN');
  const approved = [
    { state: 'CHANGES_REQUESTED', submitted_at: '2026-12-04T10:00:00Z' },
    { state: 'APPROVED', submitted_at: '2026-12-04T12:00:00Z' },
  ];
  assert.equal(mapGithubPr('HasanAsgap', 'shipcheck', open, approved, []).approved, true);
  assert.equal(mapGithubPr('HasanAsgap', 'shipcheck', open, [], []).approved, false);
});

test('mapGithubPr: closed-without-merge maps to DECLINED, never open', () => {
  const closed = { number: 9, state: 'closed', merged: false, title: 'abandoned', html_url: 'https://github.com/HasanAsgap/shipcheck/pull/9', head: { sha: 'abc' } };
  assert.equal(mapGithubPr('HasanAsgap', 'shipcheck', closed, [], []).state, 'DECLINED');
});

test('mapGithubPr: failing check run sets checksFailed; no runs means false', () => {
  const open = { number: 14, state: 'open', merged: false, title: 'Fix round 6', html_url: 'https://github.com/HasanAsgap/shipcheck/pull/14', head: { sha: 'abc' } };
  const runs = [
    { name: 'Test ShipCheck', status: 'completed', conclusion: 'success' },
    { name: 'Lint', status: 'completed', conclusion: 'failure' },
  ];
  assert.equal(mapGithubPr('HasanAsgap', 'shipcheck', open, [], runs).checksFailed, true);
  assert.equal(mapGithubPr('HasanAsgap', 'shipcheck', open, [], []).checksFailed, false);
  // In-progress runs are not failures yet.
  const pending = [{ name: 'Test ShipCheck', status: 'in_progress', conclusion: null }];
  assert.equal(mapGithubPr('HasanAsgap', 'shipcheck', open, [], pending).checksFailed, false);
  // 'cancelled' (superseded by a newer push) is not a failing check.
  const cancelled = [{ name: 'Test ShipCheck', status: 'completed', conclusion: 'cancelled' }];
  assert.equal(mapGithubPr('HasanAsgap', 'shipcheck', open, [], cancelled).checksFailed, false);
});

test('validatePat accepts GitHub token shapes, rejects the rest', () => {
  assert.equal(validatePat('github_pat_11ABCDEFG0aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789abcd').ok, true);
  assert.equal(validatePat('ghp_abcdefghij1234567890abcdefghij1234').ok, true);
  assert.equal(validatePat('').ok, false);
  assert.equal(validatePat('not a token').ok, false);
  assert.equal(validatePat('ghp_short').ok, false);
  assert.equal(validatePat('x'.repeat(256)).ok, false);
});
