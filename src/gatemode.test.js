// Unit tests for the ship-gate mode storage (src/gatemode.js) — run with
// `npm test` (node:test, no deps). The Forge KVS is replaced by a
// Map-backed stub; the real KVS is exercised only after deploy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GATE_PROPERTY_KEY,
  GATE_MODES,
  DEFAULT_GATE_MODE,
  gateModeKey,
  gateLastRunKey,
  gateOverrideReasonKey,
  MAX_OVERRIDE_REASON_LENGTH,
  parseOverrideReason,
  getOverrideReason,
  saveOverrideReason,
  gateRunInfo,
  parseGateMode,
  resolveGateMode,
  getGateMode,
  saveGateMode,
  recordGateRun,
  getGateLastRun,
  formatGateLastRun,
} from './gatemode.js';
import { getGovEvents, issueGovKey, projectGovKey } from './govlog.js';

const store = () => {
  const map = new Map();
  return {
    map,
    get: async (k) => (map.has(k) ? map.get(k) : null),
    set: async (k, v) => { map.set(k, v); },
  };
};
const brokenStore = {
  get: async () => { throw new Error('kvs down'); },
  set: async () => { throw new Error('kvs down'); },
};

test('gateModeKey namespaces the mode per project', () => {
  assert.equal(gateModeKey('ship'), 'gate-mode:SHIP');
  assert.equal(gateModeKey('  SHIP-1 '), 'gate-mode:SHIP-1');
});

test('parseGateMode accepts the four modes, bare or wrapped, case-insensitive', () => {
  assert.equal(parseGateMode('block'), 'block');
  assert.equal(parseGateMode({ mode: 'warn' }), 'warn');
  assert.equal(parseGateMode('OFF'), 'off');
  assert.equal(parseGateMode('  Block  '), 'block');
  assert.equal(parseGateMode('note'), 'note');
  assert.equal(parseGateMode({ mode: 'NOTE' }), 'note');
});

test('parseGateMode falls back to the default on anything else', () => {
  assert.equal(parseGateMode(undefined), DEFAULT_GATE_MODE);
  assert.equal(parseGateMode(null), DEFAULT_GATE_MODE);
  assert.equal(parseGateMode({}), DEFAULT_GATE_MODE);
  assert.equal(parseGateMode('nuke'), DEFAULT_GATE_MODE);
  assert.equal(parseGateMode({ mode: 'blockk' }), DEFAULT_GATE_MODE);
  assert.equal(DEFAULT_GATE_MODE, 'warn');
  assert.deepEqual(GATE_MODES, ['off', 'warn', 'note', 'block']);
  assert.equal(GATE_PROPERTY_KEY, 'shipcheck-ship-gate');
});

test('resolveGateMode: the settings page (KVS) wins over the property', () => {
  assert.equal(resolveGateMode('block', 'warn'), 'block');
  assert.equal(resolveGateMode({ mode: 'off' }, 'block'), 'off');
  assert.equal(resolveGateMode(null, 'block'), 'block');
  assert.equal(resolveGateMode(null, null), 'warn');
  assert.equal(resolveGateMode(undefined, undefined), 'warn');
});

test('getGateMode reports the source it read from', async () => {
  const s = store();
  assert.deepEqual(await getGateMode('SHIP', { store: s }), { mode: 'warn', source: 'defaults' });
  assert.deepEqual(
    await getGateMode('SHIP', { store: s, fetchProperty: async () => ({ mode: 'block' }) }),
    { mode: 'block', source: 'property' },
  );
  assert.deepEqual(
    await getGateMode('SHIP', { store: s, fetchProperty: async () => 'off' }),
    { mode: 'off', source: 'property' },
  );
  // Fix round 19 (P0): the raw Jira {key, value} wrapper is unwrapped —
  // without it the mirrored property read `warn` forever.
  assert.deepEqual(
    await getGateMode('SHIP', { store: s, fetchProperty: async () => ({ key: 'shipcheck-ship-gate', value: { mode: 'block' } }) }),
    { mode: 'block', source: 'property' },
  );
  assert.deepEqual(
    await getGateMode('SHIP', { store: s, fetchProperty: async () => ({ key: 'shipcheck-ship-gate', value: 'note' }) }),
    { mode: 'note', source: 'property' },
  );
  await s.set(gateModeKey('SHIP'), { mode: 'block', updatedAt: Date.now() });
  assert.deepEqual(
    await getGateMode('SHIP', { store: s, fetchProperty: async () => 'warn' }),
    { mode: 'block', source: 'kvs' },
  );
});

test('getGateMode never throws on a broken store or property read', async () => {
  assert.deepEqual(await getGateMode('SHIP', { store: brokenStore }), { mode: 'warn', source: 'defaults' });
  assert.deepEqual(
    await getGateMode('SHIP', { store: store(), fetchProperty: async () => { throw new Error('rest down'); } }),
    { mode: 'warn', source: 'defaults' },
  );
});

test('saveGateMode validates, persists, and returns the property mirror', async () => {
  const s = store();
  const saved = await saveGateMode('SHIP', 'block', s);
  assert.equal(saved.ok, true);
  assert.equal(saved.mode, 'block');
  assert.equal(saved.source, 'kvs');
  assert.deepEqual(saved.propertyBody, { mode: 'block' });
  assert.match(saved.mirror, /PUT \/rest\/api\/3\/project\/SHIP\/properties\/shipcheck-ship-gate/);
  assert.match(saved.mirror, /"mode":"block"/);
  assert.equal((await s.get(gateModeKey('SHIP'))).mode, 'block');
  // The saved value reads back as the effective mode.
  assert.deepEqual(await getGateMode('SHIP', { store: s }), { mode: 'block', source: 'kvs' });
});

test('saveGateMode rejects unknown modes and never silently defaults a save', async () => {
  const s = store();
  for (const bad of ['nuke', '', null, undefined, { mode: 'blockk' }]) {
    const r = await saveGateMode('SHIP', bad, s);
    assert.equal(r.ok, false);
    assert.match(r.errors[0], /off, warn, note, or block/);
  }
  assert.equal(await s.get(gateModeKey('SHIP')), null);
  // 'note' is a real mode since round 12 — it saves like the others.
  assert.equal((await saveGateMode('SHIP', 'note', s)).ok, true);
  assert.equal((await s.get(gateModeKey('SHIP'))).mode, 'note');
});

test('saveGateMode reports a broken store instead of throwing', async () => {
  const r = await saveGateMode('SHIP', 'warn', brokenStore);
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /Could not save/);
});

// --- Last-run marker (fix round 11: proof the validator ever ran) ------

test('gateLastRunKey namespaces the marker per project', () => {
  assert.equal(gateLastRunKey('ship'), 'gate-last-run:SHIP');
  assert.equal(gateLastRunKey('  SHIP-1 '), 'gate-last-run:SHIP-1');
  assert.notEqual(gateLastRunKey('SHIP'), gateModeKey('SHIP'));
});

test('recordGateRun + getGateLastRun round-trip; null when never run', async () => {
  const s = store();
  assert.equal(await getGateLastRun('SHIP', s), null);
  const ok = await recordGateRun('SHIP', { issueKey: 'SHIP-6', mode: 'block', decision: 'block' }, s);
  assert.equal(ok, true);
  const run = await getGateLastRun('SHIP', s);
  assert.equal(run.issueKey, 'SHIP-6');
  assert.equal(run.mode, 'block');
  assert.equal(run.decision, 'block');
  assert.equal(typeof run.updatedAt, 'number');
  // A second run overwrites the marker; another project is separate.
  await recordGateRun('SHIP', { issueKey: 'SHIP-1', mode: 'warn', decision: 'warn' }, s);
  assert.equal((await getGateLastRun('SHIP', s)).issueKey, 'SHIP-1');
  assert.equal(await getGateLastRun('OTHER', s), null);
});

test('recordGateRun / getGateLastRun never throw on a broken store', async () => {
  assert.equal(await recordGateRun('SHIP', { issueKey: 'SHIP-6', mode: 'block', decision: 'block' }, brokenStore), false);
  assert.equal(await getGateLastRun('SHIP', brokenStore), null);
});

// --- Override reason (fix round 14, P0-4a) ------------------------------

test('gateOverrideReasonKey namespaces the reason per project', () => {
  assert.equal(gateOverrideReasonKey('ship'), 'gate-override-reason:SHIP');
  assert.equal(gateOverrideReasonKey('  SHIP-1 '), 'gate-override-reason:SHIP-1');
  assert.notEqual(gateOverrideReasonKey('SHIP'), gateModeKey('SHIP'));
  assert.notEqual(gateOverrideReasonKey('SHIP'), gateLastRunKey('SHIP'));
  assert.equal(MAX_OVERRIDE_REASON_LENGTH, 500);
});

test('parseOverrideReason trims, drops empties, truncates long reasons', () => {
  assert.equal(parseOverrideReason('  Hotfix for the outage  '), 'Hotfix for the outage');
  assert.equal(parseOverrideReason({ reason: '  Ship it  ' }), 'Ship it');
  assert.equal(parseOverrideReason(''), null);
  assert.equal(parseOverrideReason('   '), null);
  assert.equal(parseOverrideReason(null), null);
  assert.equal(parseOverrideReason(undefined), null);
  assert.equal(parseOverrideReason({}), null);
  assert.equal(parseOverrideReason(42), null);
  const long = 'x'.repeat(600);
  const parsed = parseOverrideReason(long);
  assert.equal(parsed.length, 500);
  assert.equal(parsed, 'x'.repeat(500));
});

test('saveOverrideReason + getOverrideReason round-trip; per-project isolation', async () => {
  const s = store();
  assert.equal(await getOverrideReason('SHIP', s), null);
  const saved = await saveOverrideReason('SHIP', '  Hotfix for the checkout outage  ', s);
  assert.equal(saved.ok, true);
  assert.equal(saved.reason, 'Hotfix for the checkout outage');
  assert.equal(typeof saved.updatedAt, 'number');
  const back = await getOverrideReason('SHIP', s);
  assert.equal(back.reason, 'Hotfix for the checkout outage');
  assert.equal(back.updatedAt, saved.updatedAt);
  // Another project sees nothing; overwriting replaces the reason.
  assert.equal(await getOverrideReason('OTHER', s), null);
  await saveOverrideReason('SHIP', 'Second reason', s);
  assert.equal((await getOverrideReason('SHIP', s)).reason, 'Second reason');
});

test('saveOverrideReason rejects an empty reason and never throws on a broken store', async () => {
  const s = store();
  for (const bad of ['', '   ', null, undefined]) {
    const r = await saveOverrideReason('SHIP', bad, s);
    assert.equal(r.ok, false);
    assert.match(r.errors[0], /empty reason/i);
  }
  assert.equal(await s.get(gateOverrideReasonKey('SHIP')), null);
  assert.equal(await getOverrideReason('SHIP', brokenStore), null);
  const r = await saveOverrideReason('SHIP', 'Hotfix', brokenStore);
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /Could not save/);
});

test('gateRunInfo carries the reason only when non-empty; recordGateRun persists it', async () => {
  const withReason = gateRunInfo({ issueKey: 'SHIP-8', mode: 'note', decision: 'note', reason: 'Hotfix for the outage' });
  assert.equal(withReason.reason, 'Hotfix for the outage');
  assert.equal(withReason.decision, 'note');
  assert.equal(typeof withReason.updatedAt, 'number');
  const withoutReason = gateRunInfo({ issueKey: 'SHIP-8', mode: 'block', decision: 'block', reason: '   ' });
  assert.equal('reason' in withoutReason, false);
  assert.equal('reason' in gateRunInfo({ issueKey: 'SHIP-8', mode: 'note', decision: 'note' }), false);
  // Round-trip through the marker store.
  const s = store();
  await recordGateRun('SHIP', { issueKey: 'SHIP-8', mode: 'note', decision: 'note', reason: 'Hotfix for the outage' }, s);
  assert.equal((await getGateLastRun('SHIP', s)).reason, 'Hotfix for the outage');
  await recordGateRun('SHIP', { issueKey: 'SHIP-9', mode: 'block', decision: 'block' }, s);
  assert.equal('reason' in (await getGateLastRun('SHIP', s)), false);
});

// --- Last-run formatting + governance log (fix round 20) ---------------

test('formatGateLastRun mirrors the settings page line, never "[object Object]"', () => {
  const formatted = formatGateLastRun({ updatedAt: Date.parse('2026-12-05T01:22:06.000Z'), issueKey: 'SBOX-12', mode: 'warn', decision: 'warn' });
  assert.match(formatted, /on SBOX-12/);
  assert.match(formatted, /decision warn/);
  assert.match(formatted, /\(mode warn\)/);
  assert.match(formatted, /2026/);
  assert.doesNotMatch(formatted, /\[object Object\]/);
  assert.doesNotMatch(formatted, /undefined/);
  // Legacy markers carry `at` instead of `updatedAt`; missing pieces are
  // omitted, never printed as "undefined".
  assert.match(formatGateLastRun({ at: '2026-12-04T15:00:00.000Z', issueKey: 'SHIP-1' }), /on SHIP-1/);
  assert.doesNotMatch(formatGateLastRun({ at: '2026-12-04T15:00:00.000Z', issueKey: 'SHIP-1' }), /undefined/);
  assert.equal(formatGateLastRun({}), null);
  assert.equal(formatGateLastRun(null), null);
  assert.equal(formatGateLastRun('2026-12-05'), null);
});

test('recordGateRun appends a validator-decision event to the issue log', async () => {
  const s = store();
  assert.equal(await recordGateRun('SHIP', { issueKey: 'SHIP-6', mode: 'block', decision: 'block' }, s), true);
  const events = await getGovEvents('issue', 'SHIP-6', s);
  assert.equal(events.length, 1);
  assert.equal(events[0].kind, 'validator-decision');
  assert.equal(events[0].decision, 'block');
  assert.equal(events[0].mode, 'block');
  assert.equal(events[0].issueKey, 'SHIP-6');
  assert.match(events[0].at, /^\d{4}-\d{2}-\d{2}T/);
  // The marker itself is untouched by the log wiring.
  assert.equal((await getGateLastRun('SHIP', s)).decision, 'block');
  // A broken store still reports false and never throws — the log is
  // best-effort inside the marker write, not a second failure mode.
  assert.equal(await recordGateRun('SHIP', { issueKey: 'SHIP-6', mode: 'block', decision: 'block' }, brokenStore), false);
  assert.equal(s.map.get(issueGovKey('SHIP-6')).length, 1);
});

test('saveGateMode + saveOverrideReason append project-log events', async () => {
  const s = store();
  assert.equal((await saveGateMode('SHIP', 'note', s)).ok, true);
  assert.equal((await saveOverrideReason('SHIP', 'Hotfix for the outage', s)).ok, true);
  const events = await getGovEvents('project', 'SHIP', s);
  assert.equal(events.length, 2);
  assert.equal(events[0].kind, 'mode-change');
  assert.equal(events[0].mode, 'note');
  assert.equal(events[1].kind, 'reason-change');
  assert.equal(s.map.get(projectGovKey('SHIP')).length, 2);
  // A rejected save records nothing.
  const s2 = store();
  assert.equal((await saveGateMode('SHIP', 'nuke', s2)).ok, false);
  assert.deepEqual(await getGovEvents('project', 'SHIP', s2), []);
});
