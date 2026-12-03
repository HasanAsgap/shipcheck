import test from 'node:test';
import assert from 'node:assert/strict';
import { validateConfig, defaultConfig, projectConfigKey } from './config.js';
import { WEIGHTS, DEFAULT_BANDS, TUNABLE_WEIGHTS } from './scoring.js';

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
