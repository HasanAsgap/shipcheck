// Tests for src/history.js (pure snapshot logic — no KVS needed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldAppend, appendSnapshot, historyKey, MAX_SNAPSHOTS, SNAPSHOT_MIN_AGE_MS } from './history.js';

const snap = (score, band, at) => ({ score, band, at: at || '2026-12-03T10:00:00.000Z' });

test('historyKey normalises the issue key', () => {
  assert.equal(historyKey('ship-27'), 'history:SHIP-27');
  assert.equal(historyKey('  SHIP-12 '), 'history:SHIP-12');
});

test('shouldAppend: first snapshot always appends', () => {
  assert.equal(shouldAppend([], snap(34, 'Not ready')), true);
  assert.equal(shouldAppend(null, snap(34, 'Not ready')), true);
});

test('shouldAppend: same score+band within 24h does not append', () => {
  const history = [snap(34, 'Not ready', '2026-12-03T10:00:00.000Z')];
  assert.equal(shouldAppend(history, snap(34, 'Not ready', '2026-12-03T12:00:00.000Z')), false);
});

test('shouldAppend: score change appends', () => {
  const history = [snap(34, 'Not ready', '2026-12-03T10:00:00.000Z')];
  assert.equal(shouldAppend(history, snap(57, 'At risk', '2026-12-03T12:00:00.000Z')), true);
});

test('shouldAppend: band change appends even at the same score', () => {
  const history = [snap(50, 'At risk', '2026-12-03T10:00:00.000Z')];
  assert.equal(shouldAppend(history, snap(50, 'Not ready', '2026-12-03T12:00:00.000Z')), true);
});

test('shouldAppend: same score+band after 24h appends (daily heartbeat)', () => {
  const history = [snap(34, 'Not ready', '2026-12-03T10:00:00.000Z')];
  const later = new Date(Date.parse('2026-12-03T10:00:00.000Z') + SNAPSHOT_MIN_AGE_MS + 1000).toISOString();
  assert.equal(shouldAppend(history, snap(34, 'Not ready', later)), true);
});

test('appendSnapshot: trims to MAX_SNAPSHOTS, newest kept', () => {
  const history = Array.from({ length: MAX_SNAPSHOTS }, (_, i) => snap(30 + i, 'Not ready', `2026-12-0${1 + (i % 9)}T10:00:00.000Z`));
  const next = appendSnapshot(history, snap(99, 'Ready'));
  assert.equal(next.length, MAX_SNAPSHOTS);
  assert.equal(next[next.length - 1].score, 99);
  assert.equal(next[0].score, 31);
});
