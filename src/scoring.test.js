// Unit tests for the ShipCheck scoring engine — run with `npm test` (node:test, no deps).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeReadiness, WEIGHTS } from './scoring.js';

const NOW = '2026-11-26T00:00:00.000Z';
const baseIssue = {
  key: 'SHIP-1',
  summary: 'Test epic',
  status: 'In Progress',
  duedate: null,
  updated: '2026-11-25T00:00:00.000Z',
};
const child = (key, status = 'Done') => ({
  key,
  summary: 'Do a thing',
  status,
  issuetype: 'Story',
  assignee: null,
  labels: [],
  updated: '2026-11-25T00:00:00.000Z',
});
const page = (title = 'Decision: ship it', lastUpdated = '2026-11-20T00:00:00.000Z') => ({
  id: '1',
  title,
  url: 'https://example.atlassian.net/wiki/pages/1',
  lastUpdated,
});
const testChild = () => ({
  key: 'SHIP-2',
  summary: 'Add regression tests',
  status: 'Done',
  issuetype: 'Task',
  assignee: null,
  labels: ['qa'],
  updated: '2026-11-25T00:00:00.000Z',
});

test('all-clear epic scores 100 and is Ready', () => {
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [],
    pullRequests: [{ id: '1', title: 'PR', state: 'MERGED', approved: true, checksFailed: false }],
    pages: [page()],
    assigneeLoad: [{ accountId: 'a', displayName: 'Ana', openCount: 3 }],
    comments: [{ createdAt: '2026-11-25T00:00:00.000Z' }],
  });
  assert.equal(r.score, 100);
  assert.equal(r.band, 'Ready');
  assert.equal(r.findings.length, 0);
});

test('open blockers drag the score down, capped at 45', () => {
  const blockers = [1, 2, 3, 4].map((i) => ({
    key: `SHIP-9${i}`,
    summary: `Blocker ${i}`,
    status: 'In Progress',
    priority: 'High',
    url: null,
  }));
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers,
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  // 4 blockers x 15 = 60, capped at 45 -> 100 - 45 = 55
  assert.equal(r.score, 55);
  assert.equal(r.band, 'At risk');
  assert.equal(r.findings[0].severity, 'blocker');
  assert.equal(r.counts.openBlockers, 4);
});

test('one blocker costs exactly 15 points', () => {
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [{ key: 'SHIP-99', summary: 'DB migration', status: 'To Do', priority: 'Highest', url: null }],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  assert.equal(r.score, 85);
  assert.equal(r.band, 'Ready');
});

test('score falls as more child work stays open', () => {
  const allOpen = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2', 'In Progress'), child('SHIP-3', 'To Do'), testChild()],
    blockers: [],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  // 2 of 3 open -> 20 * 2/3 = 13 (rounded)
  assert.equal(allOpen.score, 87);
  const allDone = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), child('SHIP-3'), testChild()],
    blockers: [],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  assert.equal(allDone.score, 100);
  assert.ok(allOpen.score < allDone.score);
});

test('merged PRs help nothing extra, unapproved PRs cost 8 each (capped)', () => {
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [],
    pullRequests: [
      { id: '1', title: 'PR one', state: 'OPEN', approved: false, checksFailed: false },
      { id: '2', title: 'PR two', state: 'OPEN', approved: false, checksFailed: true },
      { id: '3', title: 'PR three', state: 'MERGED', approved: true, checksFailed: false },
    ],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  // unapproved 2 x 8 = 16, failed checks 1 x 10 = 10, total 26 (under 30 cap) -> 74
  assert.equal(r.score, 74);
  assert.equal(r.band, 'At risk');
});

test('overdue due date costs 15 and is a blocker finding', () => {
  const r = computeReadiness({
    now: NOW,
    issue: { ...baseIssue, duedate: '2026-11-20' },
    children: [child('SHIP-2'), testChild()],
    blockers: [],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  assert.equal(r.score, 85);
  assert.ok(r.findings.some((f) => f.id === 'due-overdue' && f.severity === 'blocker'));
});

test('missing decision page and missing test evidence each cost points', () => {
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2', 'In Progress')],
    blockers: [],
    pullRequests: [],
    pages: [],
    assigneeLoad: [],
    comments: [],
  });
  // open child 1/1 -> -20, no page -10, no test evidence -8 -> 62
  assert.equal(r.score, 62);
  assert.ok(r.findings.some((f) => f.id === 'no-decision-page'));
  assert.ok(r.findings.some((f) => f.id === 'no-test-evidence'));
});

test('stale decision page costs 8; fresh page costs nothing', () => {
  const stale = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [],
    pullRequests: [],
    pages: [page('Decision: ship it', '2026-01-01T00:00:00.000Z')],
    assigneeLoad: [],
    comments: [],
  });
  assert.equal(stale.score, 92);
  assert.ok(stale.findings.some((f) => f.id === 'stale-decision-page'));
});

test('overloaded assignee costs 5', () => {
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [{ accountId: 'a', displayName: 'Ana', openCount: 12 }],
    comments: [],
  });
  assert.equal(r.score, 95);
  assert.ok(r.findings.some((f) => f.id === 'assignee-overload'));
});

test('worst case floors at 0 and is Not ready', () => {
  const r = computeReadiness({
    now: NOW,
    issue: { ...baseIssue, duedate: '2026-11-01', updated: '2026-10-01T00:00:00.000Z' },
    children: Array.from({ length: 6 }, (_, i) => child(`SHIP-1${i}`, 'To Do')),
    blockers: [1, 2, 3].map((i) => ({ key: `SHIP-8${i}`, summary: 'blocked', status: 'To Do', priority: 'High', url: null })),
    pullRequests: [1, 2, 3].map((i) => ({ id: `${i}`, title: `PR ${i}`, state: 'OPEN', approved: false, checksFailed: true })),
    pages: [],
    assigneeLoad: [{ accountId: 'a', displayName: 'Ana', openCount: 20 }],
    comments: [],
  });
  assert.equal(r.score, 0);
  assert.equal(r.band, 'Not ready');
});

test('bands: 80 Ready, 50-79 At risk, below 50 Not ready', () => {
  const mk = (scoreTarget) => {
    // Use a single blocker (15) plus N unapproved PRs (8 each) to walk the bands.
    const prs = Array.from({ length: scoreTarget }, (_, i) => ({
      id: `${i}`, title: `PR ${i}`, state: 'OPEN', approved: false, checksFailed: false,
    }));
    return computeReadiness({
      now: NOW,
      issue: baseIssue,
      children: [child('SHIP-2'), testChild()],
      blockers: [],
      pullRequests: prs,
      pages: [page()],
      assigneeLoad: [],
      comments: [],
    });
  };
  assert.equal(mk(0).band, 'Ready'); // 100
  assert.equal(mk(2).band, 'Ready'); // 84
  assert.equal(mk(3).band, 'At risk'); // 76
  assert.equal(mk(4).band, 'At risk'); // 4 PRs x 8 = 32, capped at 24 -> 76
  assert.equal(mk(4).score, 76);
  // Not ready needs a heavier hit: 3 blockers (45) + 2 unapproved PRs (16) = 39.
  const notReady = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [1, 2, 3].map((i) => ({ key: `SHIP-9${i}`, summary: 'blocked', status: 'To Do', priority: 'High', url: null })),
    pullRequests: [1, 2].map((i) => ({ id: `${i}`, title: `PR ${i}`, state: 'OPEN', approved: false, checksFailed: false })),
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  assert.equal(notReady.score, 39);
  assert.equal(notReady.band, 'Not ready');
});

test('weights table is internally consistent', () => {
  assert.equal(WEIGHTS.blockerEach, 15);
  assert.equal(WEIGHTS.blockerCap, 45);
  assert.ok(WEIGHTS.prTotalCap >= WEIGHTS.prUnapprovedEach);
});
