// Unit tests for the minute audit sweeper (src/sweeper.js, fix round 18)
// — run with `npm test` (node:test, no deps). The flush is stubbed;
// the registry helpers are the real ones from src/audit.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handler, SWEEP_MAX_KEYS_PER_TICK } from './sweeper.js';
import {
  auditPendingRegistryKey,
  addToPendingRegistry,
  readPendingRegistry,
} from './audit.js';

const store = () => {
  const map = new Map();
  return {
    map,
    get: async (k) => (map.has(k) ? map.get(k) : null),
    set: async (k, v) => { map.set(k, v); },
    delete: async (k) => { map.delete(k); },
  };
};
const brokenStore = {
  get: async () => { throw new Error('kvs down'); },
  set: async () => { throw new Error('kvs down'); },
  delete: async () => { throw new Error('kvs down'); },
};

const logs = () => {
  const lines = [];
  return { lines, log: (event, data) => { lines.push({ event, ...data }); } };
};

test('sweeper: an empty registry is a silent no-op (no flush, no log)', async () => {
  const s = store();
  const l = logs();
  let flushed = 0;
  const r = await handler({}, { store: s, log: l.log, flushPendingAudit: async () => { flushed += 1; return { ok: true, outcome: 'posted' }; } });
  assert.deepEqual(r, { statusCode: 204 });
  assert.equal(flushed, 0);
  assert.equal(l.lines.length, 0);
});

test('sweeper: a posted key leaves the registry, counts once, logs once', async () => {
  const s = store();
  const l = logs();
  await addToPendingRegistry('SHIP-1', s);
  const seen = [];
  const r = await handler({}, {
    store: s,
    log: l.log,
    flushPendingAudit: async (key) => { seen.push(key); return { ok: true, outcome: 'posted', id: '10025' }; },
  });
  assert.deepEqual(r, { statusCode: 204 });
  assert.deepEqual(seen, ['SHIP-1']);
  assert.deepEqual(await readPendingRegistry(s), []);
  assert.equal(l.lines.length, 1);
  assert.equal(l.lines[0].event, 'ship-audit-sweep');
  assert.equal(l.lines[0].checked, 1);
  assert.equal(l.lines[0].posted, 1);
  assert.equal(l.lines[0].failed, 0);
  assert.equal(l.lines[0].remaining, 0);
});

test('sweeper: a key with nothing pending (outcome none) is cleaned, not posted', async () => {
  const s = store();
  const l = logs();
  await addToPendingRegistry('SHIP-1', s);
  const r = await handler({}, {
    store: s,
    log: l.log,
    flushPendingAudit: async () => ({ ok: true, outcome: 'none' }),
  });
  assert.deepEqual(r, { statusCode: 204 });
  assert.equal(l.lines[0].posted, 0);
  assert.equal(l.lines[0].remaining, 0);
  assert.deepEqual(await readPendingRegistry(s), []);
});

test('sweeper: a failed flush keeps its registry entry for the next tick', async () => {
  const s = store();
  const l = logs();
  await addToPendingRegistry('SHIP-1', s);
  const r = await handler({}, {
    store: s,
    log: l.log,
    flushPendingAudit: async () => ({ ok: false, outcome: 'failed', error: 'post failed' }),
  });
  assert.deepEqual(r, { statusCode: 204 });
  assert.equal(l.lines[0].failed, 1);
  assert.equal(l.lines[0].posted, 0);
  assert.equal(l.lines[0].remaining, 1);
  assert.deepEqual(await readPendingRegistry(s), ['SHIP-1']);
});

test('sweeper: a throwing flush is counted as failed, never escapes', async () => {
  const s = store();
  const l = logs();
  await addToPendingRegistry('SHIP-1', s);
  const r = await handler({}, {
    store: s,
    log: l.log,
    flushPendingAudit: async () => { throw new Error('boom'); },
  });
  assert.deepEqual(r, { statusCode: 204 });
  assert.equal(l.lines[0].failed, 1);
  assert.equal(l.lines[0].remaining, 1);
  assert.deepEqual(await readPendingRegistry(s), ['SHIP-1']);
});

test('sweeper: at most 5 keys per tick, leftovers stay for the next tick', async () => {
  const s = store();
  const l = logs();
  for (let i = 1; i <= 8; i++) await addToPendingRegistry(`SHIP-${i}`, s);
  let flushed = 0;
  const r = await handler({}, {
    store: s,
    log: l.log,
    flushPendingAudit: async () => { flushed += 1; return { ok: true, outcome: 'posted' }; },
  });
  assert.deepEqual(r, { statusCode: 204 });
  assert.equal(SWEEP_MAX_KEYS_PER_TICK, 5);
  assert.equal(flushed, 5);
  assert.equal(l.lines[0].checked, 5);
  assert.equal(l.lines[0].posted, 5);
  assert.equal(l.lines[0].remaining, 3);
  assert.equal((await readPendingRegistry(s)).length, 3);
});

test('sweeper: a broken store never throws', async () => {
  const l = logs();
  const r = await handler({}, {
    store: brokenStore,
    log: l.log,
    flushPendingAudit: async () => ({ ok: true, outcome: 'posted' }),
  });
  assert.deepEqual(r, { statusCode: 204 });
});

test('registry: add dedupes and uppercases, remove drops only its key', async () => {
  const s = store();
  await addToPendingRegistry('ship-1', s);
  await addToPendingRegistry('SHIP-1', s);
  await addToPendingRegistry('SBOX-2', s);
  assert.deepEqual(await readPendingRegistry(s), ['SHIP-1', 'SBOX-2']);
  const { removeFromPendingRegistry } = await import('./audit.js');
  await removeFromPendingRegistry('ship-1', s);
  assert.deepEqual(await readPendingRegistry(s), ['SBOX-2']);
});

test('registry: a missing or malformed stored value reads as empty', async () => {
  const s = store();
  assert.deepEqual(await readPendingRegistry(s), []);
  s.map.set(auditPendingRegistryKey, 'not-an-array');
  assert.deepEqual(await readPendingRegistry(s), []);
  assert.deepEqual(await readPendingRegistry(brokenStore), []);
});
