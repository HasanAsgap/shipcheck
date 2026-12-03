// Unit tests for the ship gate (src/validator.js) — run with `npm test`
// (node:test, no deps). The Forge handler itself is not tested here
// (it needs @forge/api); the decision core is pure and fully covered.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseGateMode,
  decideShipGate,
  confirmedOpenBlockers,
  DEFAULT_GATE_MODE,
} from './validator.js';

const NOW = Date.now();
const freshEntry = (blockers) => ({
  issueKey: 'SHIP-1',
  score: 49,
  band: 'Not ready',
  blockers,
  updatedAt: NOW,
});
const crit = (key, summary = 'Payment provider sandbox down') => ({
  key,
  summary,
  priority: 'Highest',
  critical: true,
});
const nonCrit = (key) => ({ key, summary: 'Minor blocker', priority: 'High', critical: false });

test('parseGateMode accepts the three modes, bare or wrapped, case-insensitive', () => {
  assert.equal(parseGateMode('block'), 'block');
  assert.equal(parseGateMode({ mode: 'warn' }), 'warn');
  assert.equal(parseGateMode('OFF'), 'off');
  assert.equal(parseGateMode('  Block  '), 'block');
});

test('parseGateMode falls back to the default on anything else', () => {
  assert.equal(parseGateMode(undefined), DEFAULT_GATE_MODE);
  assert.equal(parseGateMode(null), DEFAULT_GATE_MODE);
  assert.equal(parseGateMode({}), DEFAULT_GATE_MODE);
  assert.equal(parseGateMode('nuke'), DEFAULT_GATE_MODE);
  assert.equal(parseGateMode({ mode: 'blockk' }), DEFAULT_GATE_MODE);
  assert.equal(DEFAULT_GATE_MODE, 'warn');
});

test('decideShipGate: off never blocks, whatever the cache says', () => {
  const d = decideShipGate({ mode: 'off', riskEntry: freshEntry([crit('SHIP-5')]), confirmedBlockers: ['SHIP-5'] });
  assert.equal(d.result, true);
  assert.equal(d.decision, 'off');
});

test('decideShipGate: no cached risk fails open', () => {
  for (const entry of [null, undefined, {}]) {
    const d = decideShipGate({ mode: 'block', riskEntry: entry, confirmedBlockers: ['SHIP-5'] });
    assert.equal(d.result, true);
    assert.equal(d.decision, 'fail-open');
  }
  // A fresh entry with NO blockers at all is not "no risk" — it is a
  // positive all-clear, so it allows (not fail-open).
  const clear = decideShipGate({ mode: 'block', riskEntry: { blockers: [], updatedAt: NOW }, confirmedBlockers: [] });
  assert.equal(clear.result, true);
  assert.equal(clear.decision, 'allow');
});

test('decideShipGate: a stale entry fails open', () => {
  const stale = freshEntry([crit('SHIP-5')]);
  stale.updatedAt = NOW - 25 * 60 * 60 * 1000;
  const d = decideShipGate({ mode: 'block', riskEntry: stale, confirmedBlockers: ['SHIP-5'] });
  assert.equal(d.result, true);
  assert.equal(d.decision, 'fail-open');
});

test('decideShipGate: cached risk with no critical blocker allows', () => {
  const d = decideShipGate({ mode: 'block', riskEntry: freshEntry([nonCrit('SHIP-9')]), confirmedBlockers: ['SHIP-9'] });
  assert.equal(d.result, true);
  assert.equal(d.decision, 'allow');
});

test('decideShipGate: block mode refuses the transition and names the blocker', () => {
  const d = decideShipGate({ mode: 'block', riskEntry: freshEntry([crit('SHIP-5')]), confirmedBlockers: ['SHIP-5'] });
  assert.equal(d.result, false);
  assert.equal(d.decision, 'block');
  assert.deepEqual(d.blockers, ['SHIP-5']);
  assert.match(d.errorMessage, /SHIP-5/);
  assert.match(d.errorMessage, /Payment provider sandbox down/);
  assert.match(d.errorMessage, /project admin/);
});

test('decideShipGate: warn mode allows but records the gate that would block', () => {
  const d = decideShipGate({ mode: 'warn', riskEntry: freshEntry([crit('SHIP-5')]), confirmedBlockers: ['SHIP-5'] });
  assert.equal(d.result, true);
  assert.equal(d.decision, 'warn');
  assert.deepEqual(d.blockers, ['SHIP-5']);
});

test('decideShipGate: a cached blocker cleared on re-check allows', () => {
  const d = decideShipGate({ mode: 'block', riskEntry: freshEntry([crit('SHIP-5')]), confirmedBlockers: [] });
  assert.equal(d.result, true);
  assert.equal(d.decision, 'allow');
  assert.equal(d.reason, 'cached blockers cleared on re-check');
});

test('decideShipGate: only the still-confirmed blockers count', () => {
  const entry = freshEntry([crit('SHIP-5'), crit('SHIP-6')]);
  const d = decideShipGate({ mode: 'block', riskEntry: entry, confirmedBlockers: ['SHIP-6'] });
  assert.equal(d.result, false);
  assert.deepEqual(d.blockers, ['SHIP-6']);
  assert.doesNotMatch(d.errorMessage, /SHIP-5/);
});

const linksJson = (links) => ({ fields: { issuelinks: links } });
const blockedBy = (key, statusName = 'To Do') => ({
  type: { inward: 'is blocked by' },
  inwardIssue: { key, fields: { status: { name: statusName } } },
});
const blocks = (key) => ({
  type: { outward: 'blocks' },
  outwardIssue: { key, fields: { status: { name: 'To Do' } } },
});

test('confirmedOpenBlockers: only still-linked, still-open cached keys count', () => {
  const json = linksJson([blockedBy('SHIP-5'), blockedBy('SHIP-6', 'Done'), blocks('SHIP-7'), blockedBy('SHIP-8')]);
  // SHIP-6 is Done (excluded); SHIP-7 is an outward 'blocks' link, not a
  // blocker of this issue (excluded); SHIP-8 is linked + open but was
  // never cached (excluded — confirmation never ADDS risk).
  assert.deepEqual(confirmedOpenBlockers(json, ['SHIP-5', 'SHIP-6', 'SHIP-7']), ['SHIP-5']);
});

test('confirmedOpenBlockers: empty cache or empty links confirm nothing', () => {
  assert.deepEqual(confirmedOpenBlockers(linksJson([blockedBy('SHIP-5')]), []), []);
  assert.deepEqual(confirmedOpenBlockers(linksJson([]), ['SHIP-5']), []);
  assert.deepEqual(confirmedOpenBlockers({}, ['SHIP-5']), []);
});
