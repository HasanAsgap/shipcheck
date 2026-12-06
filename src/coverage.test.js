// Unit tests for the per-source coverage map (fix ronde 12,
// src/coverage.js) — run with `npm test` (node:test, no deps).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCoverageMap,
  summarizeCoverage,
  classifyHttpStatus,
  classifyPrFailureReason,
  classifyTwgError,
  COVERAGE_STATUSES,
  COVERAGE_ORDER,
} from './coverage.js';

const fullEvidence = () => ({
  jira: { childCount: 3, blockerCount: 1, incidentCount: 0, childrenOk: true, incidentsOk: true },
  confluence: { readOk: true, readStatus: null, pages: [{ pageFetch: 'ok' }, { pageFetch: 'ok' }] },
  github: { linked: 1, judged: 1, failureReason: null },
  bitbucket: { linked: 0, judged: 0, failureReason: null },
  teamworkGraph: { attempted: true, commentsOk: true, goalsOk: true, commentsError: null, goalsError: null, commentCount: 2, goalCount: 1, teamsFailed: 0 },
});

const statusOf = (map, source) => map.find((e) => e.source === source).status;
const detailOf = (map, source) => map.find((e) => e.source === source).detail;

test('buildCoverageMap: all five sources, fixed order, all statuses valid', () => {
  const map = buildCoverageMap(fullEvidence());
  assert.deepEqual(map.map((e) => e.source), COVERAGE_ORDER);
  assert.deepEqual(map.map((e) => e.source), ['jira', 'confluence', 'bitbucket', 'github', 'teamwork-graph']);
  for (const e of map) assert.ok(COVERAGE_STATUSES.includes(e.status), `${e.source}: ${e.status}`);
  assert.equal(statusOf(map, 'jira'), 'read');
  assert.equal(statusOf(map, 'confluence'), 'read');
  assert.equal(statusOf(map, 'github'), 'read');
  assert.equal(statusOf(map, 'bitbucket'), 'empty');
  assert.equal(statusOf(map, 'teamwork-graph'), 'read');
});

test('buildCoverageMap: no evidence at all degrades to unknown, never throws', () => {
  for (const ev of [undefined, null, {}, { jira: null }, { teamworkGraph: 'junk' }]) {
    const map = buildCoverageMap(ev);
    assert.equal(map.length, 5);
    // Jira defaults to 'read' (the caller only builds the map after
    // fetchIssue succeeded); everything else is unknown without evidence.
    assert.equal(statusOf(map, 'confluence'), 'unknown');
    assert.equal(statusOf(map, 'github'), 'unknown');
    assert.equal(statusOf(map, 'bitbucket'), 'unknown');
    assert.equal(statusOf(map, 'teamwork-graph'), 'unknown');
  }
});

test('buildCoverageMap: jira partial failure stays read but names it in the detail', () => {
  const ev = fullEvidence();
  ev.jira.childrenOk = false;
  ev.jira.incidentsOk = false;
  const map = buildCoverageMap(ev);
  assert.equal(statusOf(map, 'jira'), 'read');
  assert.match(detailOf(map, 'jira'), /child issues could not be read/);
  assert.match(detailOf(map, 'jira'), /incidents could not be checked/);
  assert.match(detailOf(map, 'jira'), /3 child issue\(s\); 1 blocker\(s\)/);
});

test('buildCoverageMap: confluence listed with no pages is empty', () => {
  const ev = fullEvidence();
  ev.confluence.pages = [];
  const map = buildCoverageMap(ev);
  assert.equal(statusOf(map, 'confluence'), 'empty');
  assert.match(detailOf(map, 'confluence'), /no Confluence pages linked/);
});

test('buildCoverageMap: confluence list refused 403 is not-permitted, 500 is unknown', () => {
  const ev403 = fullEvidence();
  ev403.confluence = { readOk: false, readStatus: 403, pages: [] };
  assert.equal(statusOf(buildCoverageMap(ev403), 'confluence'), 'not-permitted');
  assert.match(detailOf(buildCoverageMap(ev403), 'confluence'), /HTTP 403/);

  const ev500 = fullEvidence();
  ev500.confluence = { readOk: false, readStatus: 500, pages: [] };
  assert.equal(statusOf(buildCoverageMap(ev500), 'confluence'), 'unknown');

  const evThrow = fullEvidence();
  evThrow.confluence = { readOk: false, readStatus: null, pages: [] };
  assert.equal(statusOf(buildCoverageMap(evThrow), 'confluence'), 'unknown');
});

test('buildCoverageMap: confluence read but a page freshness fetch failed stays read with a caveat', () => {
  const ev = fullEvidence();
  ev.confluence.pages = [{ pageFetch: 'ok' }, { pageFetch: 'http-403' }];
  const map = buildCoverageMap(ev);
  assert.equal(statusOf(map, 'confluence'), 'read');
  assert.match(detailOf(map, 'confluence'), /freshness unknown for 1 page\(s\) \(http-403\)/);
});

test('buildCoverageMap: github links unread — rate-limited is unknown, private (not-found) is not-permitted', () => {
  const evRate = fullEvidence();
  evRate.github = { linked: 2, judged: 0, failureReason: 'rate-limited' };
  const mapRate = buildCoverageMap(evRate);
  assert.equal(statusOf(mapRate, 'github'), 'unknown');
  assert.match(detailOf(mapRate, 'github'), /2 PR link\(s\) found, none readable live \(rate-limited\)/);

  const evPrivate = fullEvidence();
  evPrivate.github = { linked: 1, judged: 0, failureReason: 'not-found' };
  assert.equal(statusOf(buildCoverageMap(evPrivate), 'github'), 'not-permitted');

  const evAuth = fullEvidence();
  evAuth.github = { linked: 1, judged: 0, failureReason: 'unauthorized' };
  assert.equal(statusOf(buildCoverageMap(evAuth), 'github'), 'not-permitted');
});

test('buildCoverageMap: github partly judged is read and counts the unread remainder', () => {
  const ev = fullEvidence();
  ev.github = { linked: 3, judged: 1, failureReason: 'rate-limited' };
  const map = buildCoverageMap(ev);
  assert.equal(statusOf(map, 'github'), 'read');
  assert.match(detailOf(map, 'github'), /1 of 3 linked PR\(s\) read live; 2 still unread/);
});

test('buildCoverageMap: bitbucket mirrors the github rules', () => {
  const ev = fullEvidence();
  ev.bitbucket = { linked: 1, judged: 0, failureReason: 'unreachable' };
  assert.equal(statusOf(buildCoverageMap(ev), 'bitbucket'), 'unknown');
  ev.bitbucket = { linked: 1, judged: 1, failureReason: null };
  assert.equal(statusOf(buildCoverageMap(ev), 'bitbucket'), 'read');
  ev.bitbucket = { linked: 0, judged: 0, failureReason: null };
  assert.equal(statusOf(buildCoverageMap(ev), 'bitbucket'), 'empty');
});

test('buildCoverageMap: teamwork graph never attempted is unknown (not empty)', () => {
  const ev = fullEvidence();
  ev.teamworkGraph = { attempted: false };
  const map = buildCoverageMap(ev);
  assert.equal(statusOf(map, 'teamwork-graph'), 'unknown');
  assert.match(detailOf(map, 'teamwork-graph'), /not read in this call/);
});

test('buildCoverageMap: teamwork graph read but nothing linked is empty', () => {
  const ev = fullEvidence();
  ev.teamworkGraph = { attempted: true, commentsOk: true, goalsOk: true, commentsError: null, goalsError: null, commentCount: 0, goalCount: 0, teamsFailed: 0 };
  const map = buildCoverageMap(ev);
  assert.equal(statusOf(map, 'teamwork-graph'), 'empty');
});

test('buildCoverageMap: teamwork graph half-read (comments ok, goals failed) is read with a caveat', () => {
  const ev = fullEvidence();
  ev.teamworkGraph = { attempted: true, commentsOk: true, goalsOk: false, commentsError: null, goalsError: 'http-500', commentCount: 3, goalCount: 0, teamsFailed: 1 };
  const map = buildCoverageMap(ev);
  assert.equal(statusOf(map, 'teamwork-graph'), 'read');
  assert.match(detailOf(map, 'teamwork-graph'), /3 comment\(s\)/);
  assert.match(detailOf(map, 'teamwork-graph'), /goals unread \(http-500\)/);
  assert.match(detailOf(map, 'teamwork-graph'), /team membership unread for 1 person/);
});

test('buildCoverageMap: teamwork graph both queries failed classifies the error', () => {
  const base = { attempted: true, commentsOk: false, goalsOk: false, commentCount: 0, goalCount: 0, teamsFailed: 0 };
  assert.equal(
    statusOf(buildCoverageMap({ ...fullEvidence(), teamworkGraph: { ...base, commentsError: '403 Forbidden', goalsError: '403 Forbidden' } }), 'teamwork-graph'),
    'not-permitted',
  );
  assert.equal(
    statusOf(buildCoverageMap({ ...fullEvidence(), teamworkGraph: { ...base, commentsError: 'operation not supported', goalsError: null } }), 'teamwork-graph'),
    'unsupported',
  );
  assert.equal(
    statusOf(buildCoverageMap({ ...fullEvidence(), teamworkGraph: { ...base, commentsError: 'RATE_LIMIT exceeded', goalsError: null } }), 'teamwork-graph'),
    'unknown',
  );
  assert.equal(
    statusOf(buildCoverageMap({ ...fullEvidence(), teamworkGraph: { ...base, commentsError: null, goalsError: null } }), 'teamwork-graph'),
    'unknown',
  );
});

test('classifyHttpStatus: 401/403 not-permitted, 404/410 unsupported, rest unknown', () => {
  assert.equal(classifyHttpStatus(401), 'not-permitted');
  assert.equal(classifyHttpStatus(403), 'not-permitted');
  assert.equal(classifyHttpStatus(404), 'unsupported');
  assert.equal(classifyHttpStatus(410), 'unsupported');
  assert.equal(classifyHttpStatus(429), 'unknown');
  assert.equal(classifyHttpStatus(500), 'unknown');
  assert.equal(classifyHttpStatus(0), 'unknown');
  assert.equal(classifyHttpStatus(null), 'unknown');
  assert.equal(classifyHttpStatus(undefined), 'unknown');
});

test('classifyPrFailureReason: private/unauthorized not-permitted, transient unknown', () => {
  assert.equal(classifyPrFailureReason('unauthorized'), 'not-permitted');
  assert.equal(classifyPrFailureReason('not-found'), 'not-permitted');
  assert.equal(classifyPrFailureReason('rate-limited'), 'unknown');
  assert.equal(classifyPrFailureReason('unreachable'), 'unknown');
  assert.equal(classifyPrFailureReason('not-a-github-pr'), 'unknown');
  assert.equal(classifyPrFailureReason(null), 'unknown');
});

test('classifyTwgError: permission / support / transient text', () => {
  assert.equal(classifyTwgError('403 Forbidden'), 'not-permitted');
  assert.equal(classifyTwgError('permission denied'), 'not-permitted');
  assert.equal(classifyTwgError('operation not supported for this site'), 'unsupported');
  assert.equal(classifyTwgError('Teamwork Graph preview not enabled'), 'unsupported');
  assert.equal(classifyTwgError('RATE_LIMIT'), 'unknown');
  assert.equal(classifyTwgError(''), 'unknown');
  assert.equal(classifyTwgError(null), 'unknown');
});

test('summarizeCoverage: one line per source in order', () => {
  const map = buildCoverageMap(fullEvidence());
  assert.equal(
    summarizeCoverage(map),
    'Jira: read; Confluence: read; Bitbucket: empty; GitHub: read; Teamwork Graph: read',
  );
  assert.equal(summarizeCoverage(null), '');
  assert.equal(summarizeCoverage([]), '');
});
