import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateConfig,
  defaultConfig,
  projectConfigKey,
  getProjectConfig,
  saveProjectConfig,
} from './config.js';
import { WEIGHTS, DEFAULT_BANDS, TUNABLE_WEIGHTS } from './scoring.js';

// A Map-backed KVS stub, so the config read/write paths run without Forge.
const mapStore = (initial = {}) => {
  const m = new Map(Object.entries(initial));
  return {
    get: async (k) => m.get(k),
    set: async (k, v) => { m.set(k, v); },
    delete: async (k) => { m.delete(k); },
  };
};

test('defaults are the published weights and bands, not customized', () => {
  const d = defaultConfig();
  assert.deepEqual(d.weights, WEIGHTS);
  assert.deepEqual(d.bands, DEFAULT_BANDS);
  assert.equal(d.customized, false);
});

test('projectConfigKey normalises the key', () => {
  assert.equal(projectConfigKey('ship'), 'project-config:SHIP');
  assert.equal(projectConfigKey(' SHIP-1 '), 'project-config:SHIP-1');
});

test('validateConfig applies a sane override and marks customized', () => {
  const { config, errors } = validateConfig({ weights: { blockerEach: 5 }, bands: { readyAt: 90 } });
  assert.deepEqual(errors, []);
  assert.equal(config.weights.blockerEach, 5);
  assert.equal(config.bands.readyAt, 90);
  assert.equal(config.customized, true);
  // Untouched weights stay at defaults.
  assert.equal(config.weights.dueOverdue, WEIGHTS.dueOverdue);
});

test('validateConfig ignores unknown keys and non-objects', () => {
  const { config, errors } = validateConfig({ weights: { notAWeight: 99, blockerEach: 10 }, bands: { nope: 1 } });
  assert.equal(config.weights.blockerEach, 10);
  assert.equal('notAWeight' in config.weights, false);
  assert.deepEqual(errors, []);
  assert.deepEqual(validateConfig(null).config, defaultConfig());
  assert.deepEqual(validateConfig('junk').config, defaultConfig());
});

test('validateConfig clamps out-of-range values and reports them', () => {
  const { config, errors } = validateConfig({ weights: { blockerEach: 999, dueOverdue: -5 } });
  assert.equal(config.weights.blockerEach, 30);
  assert.equal(config.weights.dueOverdue, 0);
  assert.equal(errors.length, 2);
  assert.match(errors[0], /blockerEach clamped to 30/);
});

test('validateConfig rejects atRiskAt >= readyAt and resets both bands', () => {
  const { config, errors } = validateConfig({ bands: { readyAt: 60, atRiskAt: 70 } });
  assert.deepEqual(config.bands, DEFAULT_BANDS);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /must be below readyAt/);
});

test('every tunable weight has a range', () => {
  for (const k of TUNABLE_WEIGHTS) assert.ok(k in WEIGHTS, k);
});

test('getProjectConfig: the project property wins over KVS (fix round 8)', async () => {
  const store = mapStore({ 'project-config:SHIP': { weights: { blockerEach: 3 }, bands: {} } });
  const c = await getProjectConfig('SHIP', {
    store,
    fetchProperty: async () => ({ weights: { blockerEach: 5 }, bands: { readyAt: 90 } }),
  });
  assert.equal(c.weights.blockerEach, 5);
  assert.equal(c.bands.readyAt, 90);
  assert.equal(c.source, 'project-property');
  assert.equal(c.customized, true);
});

test('getProjectConfig: no property falls back to KVS, then defaults', async () => {
  const store = mapStore({ 'project-config:SHIP': { weights: { blockerEach: 7 }, bands: {} } });
  const fromKvs = await getProjectConfig('SHIP', { store, fetchProperty: async () => null });
  assert.equal(fromKvs.weights.blockerEach, 7);
  assert.equal(fromKvs.source, 'kvs');

  const fromDefaults = await getProjectConfig('SHIP', { store: mapStore(), fetchProperty: async () => null });
  assert.deepEqual(fromDefaults.weights, WEIGHTS);
  assert.equal(fromDefaults.source, 'defaults');
  assert.equal(fromDefaults.customized, false);
});

test('getProjectConfig: a malformed property or a throwing fetcher falls back to KVS', async () => {
  const store = mapStore({ 'project-config:SHIP': { weights: { blockerEach: 7 }, bands: {} } });
  const malformed = await getProjectConfig('SHIP', { store, fetchProperty: async () => 'not-an-object' });
  assert.equal(malformed.source, 'kvs');
  const throwing = await getProjectConfig('SHIP', {
    store,
    fetchProperty: async () => { throw new Error('rest down'); },
  });
  assert.equal(throwing.source, 'kvs');
});

test('saveProjectConfig returns the property mirror for the admin', async () => {
  const store = mapStore();
  const r = await saveProjectConfig('SHIP', { weights: { blockerEach: 5 }, bands: {} }, store);
  assert.equal(r.ok, true);
  assert.equal(r.config.weights.blockerEach, 5);
  assert.deepEqual(r.propertyBody, { weights: r.config.weights, bands: r.config.bands });
  assert.match(r.mirror, /shipcheck-config/);
  assert.match(r.mirror, /SHIP/);
  // And the value is really in the store for the next read.
  const back = await getProjectConfig('SHIP', { store, fetchProperty: async () => null });
  assert.equal(back.weights.blockerEach, 5);
  assert.equal(back.source, 'kvs');
});
