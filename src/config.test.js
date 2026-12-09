import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateConfig,
  defaultConfig,
  projectConfigKey,
  getProjectConfig,
  saveProjectConfig,
  getPolicyPreset,
  applyPolicyPreset,
} from './config.js';
import { WEIGHTS, DEFAULT_BANDS, TUNABLE_WEIGHTS, POLICY_PRESETS } from './scoring.js';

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

test('getProjectConfig: a Jira {key, value} wrapper is unwrapped (fix round 19, P0)', async () => {
  const c = await getProjectConfig('SHIP', {
    store: mapStore(),
    fetchProperty: async () => ({ key: 'shipcheck-config', value: { weights: { blockerEach: 5 }, runbookSlaHours: 1 } }),
  });
  assert.equal(c.weights.blockerEach, 5);
  assert.equal(c.runbookSlaHours, 1);
  assert.equal(c.source, 'project-property');
  assert.equal(c.customized, true);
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
  assert.deepEqual(r.propertyBody, { weights: r.config.weights, bands: r.config.bands, runbookSlaHours: r.config.runbookSlaHours });
  assert.match(r.mirror, /shipcheck-config/);
  assert.match(r.mirror, /SHIP/);
  // And the value is really in the store for the next read.
  const back = await getProjectConfig('SHIP', { store, fetchProperty: async () => null });
  assert.equal(back.weights.blockerEach, 5);
  assert.equal(back.source, 'kvs');
});

// --- Configurable runbook-freshness SLA (fix round 19) ----

test('defaults carry the 90-day runbook SLA, not customized', () => {
  const d = defaultConfig();
  assert.equal(d.runbookSlaHours, 2160);
  assert.equal(d.customized, false);
});

test('validateConfig applies a runbook SLA override and marks customized', () => {
  const { config, errors } = validateConfig({ runbookSlaHours: 1 });
  assert.deepEqual(errors, []);
  assert.equal(config.runbookSlaHours, 1);
  assert.equal(config.customized, true);
  // Untouched weights stay at defaults.
  assert.deepEqual(config.weights, WEIGHTS);
});

test('validateConfig clamps the runbook SLA to 1h..2160h and reports it', () => {
  const low = validateConfig({ runbookSlaHours: 0 });
  assert.equal(low.config.runbookSlaHours, 1);
  assert.equal(low.errors.length, 1);
  assert.match(low.errors[0], /runbookSlaHours clamped to 1/);
  const high = validateConfig({ runbookSlaHours: 99999 });
  assert.equal(high.config.runbookSlaHours, 2160);
  assert.equal(high.errors.length, 1);
  assert.match(high.errors[0], /runbookSlaHours clamped to 2160/);
});

test('validateConfig ignores a non-numeric runbook SLA and keeps the default', () => {
  const { config, errors } = validateConfig({ runbookSlaHours: 'junk' });
  assert.equal(config.runbookSlaHours, 2160);
  assert.equal(config.customized, false);
  assert.equal(errors.length, 1);
});

test('saveProjectConfig persists the runbook SLA and mirrors it in propertyBody', async () => {
  const store = mapStore();
  const r = await saveProjectConfig('SHIP', { runbookSlaHours: 24 }, store);
  assert.equal(r.ok, true);
  assert.equal(r.config.runbookSlaHours, 24);
  assert.equal(r.propertyBody.runbookSlaHours, 24);
  const back = await getProjectConfig('SHIP', { store, fetchProperty: async () => null });
  assert.equal(back.runbookSlaHours, 24);
});

// Policy presets (fix ronde 17 — named presets close the gap vs ShipGate).
test('policy presets: exactly strict / standard / hotfix, unique ids', () => {
  assert.deepEqual(POLICY_PRESETS.map((p) => p.id), ['strict', 'standard', 'hotfix']);
  for (const p of POLICY_PRESETS) {
    assert.equal(typeof p.label, 'string');
    assert.ok(p.label.length > 0);
    assert.equal(typeof p.description, 'string');
    assert.deepEqual(Object.keys(p.weights).sort(), [...TUNABLE_WEIGHTS].sort());
    assert.deepEqual(Object.keys(p.bands).sort(), ['atRiskAt', 'readyAt']);
  }
});

test('policy presets: every preset validates clean (0 errors)', () => {
  for (const p of POLICY_PRESETS) {
    const { config, errors } = validateConfig({ weights: p.weights, bands: p.bands });
    assert.deepEqual(errors, [], `preset ${p.id} should validate clean`);
    for (const k of TUNABLE_WEIGHTS) assert.equal(config.weights[k], p.weights[k], `${p.id} ${k}`);
    assert.deepEqual(config.bands, p.bands);
  }
});

test('policy presets: strict is heavier than standard, hotfix lighter, on every weight and band', () => {
  const byId = Object.fromEntries(POLICY_PRESETS.map((p) => [p.id, p]));
  for (const k of TUNABLE_WEIGHTS) {
    assert.ok(byId.strict.weights[k] > byId.standard.weights[k], `strict ${k} > standard`);
    assert.ok(byId.standard.weights[k] > byId.hotfix.weights[k], `standard ${k} > hotfix`);
  }
  assert.ok(byId.strict.bands.readyAt > byId.standard.bands.readyAt);
  assert.ok(byId.standard.bands.readyAt > byId.hotfix.bands.readyAt);
  assert.ok(byId.strict.bands.atRiskAt > byId.standard.bands.atRiskAt);
  assert.ok(byId.standard.bands.atRiskAt > byId.hotfix.bands.atRiskAt);
});

test('policy presets: standard equals the published defaults, strict/hotfix are customized', () => {
  const { config: std, errors: stdErr } = validateConfig(applyPolicyPreset('standard'));
  assert.deepEqual(std.weights, WEIGHTS);
  assert.deepEqual(std.bands, DEFAULT_BANDS);
  assert.equal(std.customized, false);
  assert.deepEqual(stdErr, []);
  for (const id of ['strict', 'hotfix']) {
    const { config, errors } = validateConfig(applyPolicyPreset(id));
    assert.equal(config.customized, true, `${id} should be customized`);
    assert.deepEqual(errors, []);
  }
});

test('policy presets: unknown id returns null; getPolicyPreset returns a copy', () => {
  assert.equal(getPolicyPreset('nope'), null);
  assert.equal(applyPolicyPreset('nope'), null);
  assert.equal(getPolicyPreset(''), null);
  const a = getPolicyPreset('strict');
  const b = getPolicyPreset('strict');
  a.weights.blockerEach = 0;
  assert.notEqual(b.weights.blockerEach, 0, 'mutating one copy must not touch the next');
  assert.equal(POLICY_PRESETS.find((p) => p.id === 'strict').weights.blockerEach, 25);
});

test('policy presets: applying a preset round-trips through saveProjectConfig', async () => {
  const store = mapStore();
  const r = await saveProjectConfig('SHIP', applyPolicyPreset('hotfix'), store);
  assert.equal(r.ok, true);
  assert.equal(r.config.weights.blockerEach, 10);
  assert.equal(r.config.bands.readyAt, 70);
  assert.equal(r.config.customized, true);
  const back = await getProjectConfig('SHIP', { store, fetchProperty: async () => null });
  assert.equal(back.weights.blockerEach, 10);
  assert.equal(back.source, 'kvs');
});
