// Unit tests for the add-only risk cache (src/riskcache.js) — run with
// `npm test` (node:test, no deps). KVS is stubbed with a Map; the merge
// rule itself is pure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RISK_TTL_MS,
  riskCacheKey,
  isRiskEntryFresh,
  mergeRiskEntry,
  readRiskCache,
  recordRisk,
} from './riskcache.js';

const NOW = Date.now();
const blocker = (key, status = 'To Do', priority = 'Highest', summary = 'Blocker') => ({
  key,
  summary,
  status: { name: status },
  priority,
});

const mapStore = () => {
  const m = new Map();
  return {
    get: async (k) => m.get(k),
    set: async (k, v) => { m.set(k, v); },
    delete: async (k) => { m.delete(k); },
  };
};

test('riskCacheKey normalises the key', () => {
  assert.equal(riskCacheKey('ship-1'), 'risk-cache:SHIP-1');
  assert.equal(riskCacheKey(' SHIP-1 '), 'risk-cache:SHIP-1');
});

test('isRiskEntryFresh: fresh yes, stale no, junk no', () => {
  assert.equal(isRiskEntryFresh({ updatedAt: NOW }, NOW), true);
  assert.equal(isRiskEntryFresh({ updatedAt: NOW - RISK_TTL_MS }, NOW), true);
  assert.equal(isRiskEntryFresh({ updatedAt: NOW - RISK_TTL_MS - 1 }, NOW), false);
  assert.equal(isRiskEntryFresh(null, NOW), false);
  assert.equal(isRiskEntryFresh({}, NOW), false);
  assert.equal(isRiskEntryFresh({ updatedAt: 'soon' }, NOW), false);
});

test('mergeRiskEntry: first read builds the entry from the open blockers', () => {
  const e = mergeRiskEntry(null, [blocker('SHIP-5'), blocker('SHIP-6', 'To Do', 'High')], 49, 'Not ready', NOW);
  assert.equal(e.score, 49);
  assert.equal(e.band, 'Not ready');
  assert.equal(e.updatedAt, NOW);
  assert.deepEqual(e.blockers, [
    { key: 'SHIP-5', summary: 'Blocker', priority: 'Highest', critical: true },
    { key: 'SHIP-6', summary: 'Blocker', priority: 'High', critical: false },
  ]);
});

test('mergeRiskEntry: a blocker a later read does not see is KEPT (add-only)', () => {
  const old = mergeRiskEntry(null, [blocker('SHIP-5')], 49, 'Not ready', NOW);
  const merged = mergeRiskEntry(old, [blocker('SHIP-6', 'To Do', 'High')], 49, 'Not ready', NOW);
  assert.deepEqual(merged.blockers.map((b) => b.key), ['SHIP-5', 'SHIP-6']);
});

test('mergeRiskEntry: positive evidence — a Done blocker is REMOVED', () => {
  const old = mergeRiskEntry(null, [blocker('SHIP-5'), blocker('SHIP-6', 'To Do', 'High')], 49, 'Not ready', NOW);
  const merged = mergeRiskEntry(old, [blocker('SHIP-5', 'Done')], 64, 'At risk', NOW);
  assert.deepEqual(merged.blockers.map((b) => b.key), ['SHIP-6']);
  assert.equal(merged.score, 64);
  assert.equal(merged.band, 'At risk');
});

test('mergeRiskEntry: a stale old entry is ignored, not merged', () => {
  const old = mergeRiskEntry(null, [blocker('SHIP-5')], 49, 'Not ready', NOW - RISK_TTL_MS - 1000);
  const merged = mergeRiskEntry(old, [blocker('SHIP-6', 'To Do', 'High')], 64, 'At risk', NOW);
  assert.deepEqual(merged.blockers.map((b) => b.key), ['SHIP-6']);
});

test('recordRisk + readRiskCache round-trip through a stub store', async () => {
  const store = mapStore();
  await recordRisk('SHIP-1', [blocker('SHIP-5')], 49, 'Not ready', store);
  const read = await readRiskCache('SHIP-1', store);
  assert.equal(read.issueKey, 'SHIP-1');
  assert.deepEqual(read.blockers.map((b) => b.key), ['SHIP-5']);
  // Resolving the blocker clears it on the next record.
  await recordRisk('SHIP-1', [blocker('SHIP-5', 'Done')], 64, 'At risk', store);
  const read2 = await readRiskCache('SHIP-1', store);
  assert.deepEqual(read2.blockers, []);
});

test('recordRisk/readRiskCache never throw on a broken store', async () => {
  const broken = {
    get: async () => { throw new Error('kvs down'); },
    set: async () => { throw new Error('kvs down'); },
  };
  assert.equal(await recordRisk('SHIP-1', [blocker('SHIP-5')], 49, 'Not ready', broken), null);
  assert.equal(await readRiskCache('SHIP-1', broken), null);
});
