// Unit tests for the Release / Version Roll-up (src/versions.js) — run
// with `npm test` (node:test, no deps).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupEpicsByVersion, UNRELEASED } from './versions.js';

const row = (key, score, band, openBlockers = 0, openChildren = 0, versions = undefined) => ({
  key, summary: key, score, band, openBlockers, openChildren, ...(versions !== undefined ? { versions } : {}),
});

test('groups epics by fixVersion, least ready first, worst score wins', () => {
  const groups = groupEpicsByVersion([
    row('SHIP-1', 49, 'Not ready', 1, 2, ['1.0']),
    row('SHIP-2', 82, 'Ready', 0, 0, ['1.0']),
    row('SHIP-3', 64, 'At risk', 0, 1, ['2.0']),
  ]);
  assert.deepEqual(groups.map((g) => g.name), ['1.0', '2.0']);
  assert.equal(groups[0].worstScore, 49);
  assert.equal(groups[0].band, 'Not ready');
  assert.equal(groups[0].openBlockers, 1);
  assert.equal(groups[0].openChildren, 2);
  assert.equal(groups[1].worstScore, 64);
  assert.equal(groups[1].band, 'At risk');
});

test('an epic with no fixVersion lands in Unreleased (sorted last on ties)', () => {
  const groups = groupEpicsByVersion([
    row('SHIP-1', 64, 'At risk'),
    row('SHIP-2', 64, 'At risk', 0, 0, ['1.0']),
  ]);
  assert.deepEqual(groups.map((g) => g.name), ['1.0', UNRELEASED]);
});

test('an epic with two fixVersions appears in both', () => {
  const groups = groupEpicsByVersion([row('SHIP-1', 49, 'Not ready', 1, 0, ['1.0', '2.0'])]);
  assert.equal(groups.length, 2);
  assert.ok(groups.every((g) => g.epics.length === 1 && g.epics[0].key === 'SHIP-1'));
});

test('the group band is the worst epic band, not the band of the worst score', () => {
  // An epic can be Not ready by gate (open critical blocker) while its
  // score is still high — the release must not look Ready.
  const groups = groupEpicsByVersion([
    row('SHIP-1', 82, 'Not ready', 1, 0, ['1.0']),
    row('SHIP-2', 64, 'At risk', 0, 0, ['1.0']),
  ]);
  assert.equal(groups[0].worstScore, 64);
  assert.equal(groups[0].band, 'Not ready');
});

test('empty input groups nothing', () => {
  assert.deepEqual(groupEpicsByVersion([]), []);
  assert.deepEqual(groupEpicsByVersion(null), []);
});
