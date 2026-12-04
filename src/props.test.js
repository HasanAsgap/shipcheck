// Unit tests for unwrapEntityProperty (fix round 19, P0) — run with
// `npm test` (node:test, no deps).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unwrapEntityProperty } from './props.js';

test('unwraps the Jira {key, value} wrapper to the stored value', () => {
  assert.deepEqual(
    unwrapEntityProperty({ key: 'shipcheck-config', value: { weights: { blockerEach: 5 }, runbookSlaHours: 1 } }),
    { weights: { blockerEach: 5 }, runbookSlaHours: 1 },
  );
  assert.deepEqual(
    unwrapEntityProperty({ key: 'shipcheck-ship-gate', value: { mode: 'block' } }),
    { mode: 'block' },
  );
  assert.equal(unwrapEntityProperty({ key: 'x', value: 'off' }), 'off');
  assert.equal(unwrapEntityProperty({ key: 'x', value: null }), null);
});

test('leaves a raw value untouched (KVS shape, bare string, null)', () => {
  const config = { weights: { blockerEach: 5 }, bands: { readyAt: 90 } };
  assert.deepEqual(unwrapEntityProperty(config), config);
  assert.equal(unwrapEntityProperty('block'), 'block');
  assert.equal(unwrapEntityProperty(null), null);
  assert.equal(unwrapEntityProperty(undefined), undefined);
  assert.deepEqual(unwrapEntityProperty({ mode: 'block' }), { mode: 'block' });
});

test('does not unwrap an object that merely has a key but no value', () => {
  const odd = { key: 'shipcheck-config' };
  assert.deepEqual(unwrapEntityProperty(odd), odd);
});

test('unwrapping is idempotent', () => {
  const wrapped = { key: 'shipcheck-config', value: { runbookSlaHours: 1 } };
  assert.deepEqual(unwrapEntityProperty(unwrapEntityProperty(wrapped)), { runbookSlaHours: 1 });
});
