// Unit tests for the ship gate (src/validator.js) — run with `npm test`
// (node:test, no deps). The Forge handler itself is not tested here
// (it needs @forge/api); the decision core is pure and fully covered.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseGateMode,
  decideShipGate,
  evaluateGateRead,
  confirmedOpenBlockers,
  liveOpenCriticalBlockers,
  DEFAULT_GATE_MODE,
} from './validator.js';
import { resolveGateMode } from './gatemode.js';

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

test('decideShipGate: block mode refuses the transition and names the blocker key only', () => {
  const d = decideShipGate({ mode: 'block', riskEntry: freshEntry([crit('SHIP-5')]), confirmedBlockers: ['SHIP-5'] });
  assert.equal(d.result, false);
  assert.equal(d.decision, 'block');
  assert.deepEqual(d.blockers, ['SHIP-5']);
  assert.match(d.errorMessage, /SHIP-5/);
  // Anti-leak (fix round 12 — the round-10 judge's finding): the cached
  // summary must NEVER appear in the error. The cache is shared across
  // viewers, so a summary an admin saw could be shown to a transitioning
  // user who is not allowed to see that blocker issue. Key only.
  assert.doesNotMatch(d.errorMessage, /Payment provider sandbox down/);
  assert.match(d.errorMessage, /project admin/);
});

test('decideShipGate: note mode allows but records the ship-with-blockers', () => {
  const d = decideShipGate({ mode: 'note', riskEntry: freshEntry([crit('SHIP-5')]), confirmedBlockers: ['SHIP-5'] });
  assert.equal(d.result, true);
  assert.equal(d.decision, 'note');
  assert.deepEqual(d.blockers, ['SHIP-5']);
  assert.equal(d.errorMessage, undefined);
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
  // SHIP-6 is Done (excluded); SHIP-8 is linked + open but was never
  // cached (excluded — confirmation never ADDS risk). SHIP-7 is an
  // outward 'blocks' link — the same physical link created from the bug
  // side — and since fix round 13 it COUNTS (ignoring it let a Block-mode
  // transition sail through, proven live 4 Dec 2026 08:55).
  assert.deepEqual(confirmedOpenBlockers(json, ['SHIP-5', 'SHIP-6', 'SHIP-7']), ['SHIP-5', 'SHIP-7']);
});

test('confirmedOpenBlockers: empty cache or empty links confirm nothing', () => {
  assert.deepEqual(confirmedOpenBlockers(linksJson([blockedBy('SHIP-5')]), []), []);
  assert.deepEqual(confirmedOpenBlockers(linksJson([]), ['SHIP-5']), []);
  assert.deepEqual(confirmedOpenBlockers({}, ['SHIP-5']), []);
});

// --- Live discovery (fix round 9: the cold-start close) -------------------

const blockedByCrit = (key, statusName = 'To Do', priority = 'Highest') => ({
  type: { inward: 'is blocked by' },
  inwardIssue: { key, fields: { status: { name: statusName }, priority: { name: priority } } },
});

// Same as blockedByCrit, but the link was created from the bug side —
// on the epic it looks like an outward "blocks" link (fix round 13).
const blocksCrit = (key, statusName = 'To Do', priority = 'Highest') => ({
  type: { outward: 'blocks' },
  outwardIssue: { key, fields: { status: { name: statusName }, priority: { name: priority } } },
});

test('liveOpenCriticalBlockers: finds open Highest/Critical blockers, key only', () => {
  const json = linksJson([
    blockedByCrit('SHIP-5'),
    blockedByCrit('SHIP-6', 'To Do', 'Critical'),
    blockedByCrit('SHIP-7', 'Done', 'Highest'),
    blockedByCrit('SHIP-8', 'To Do', 'High'),
    blockedByCrit('SHIP-9', 'To Do', null),
    blocks('SHIP-10'),
    blocksCrit('SHIP-11'),
  ]);
  const found = liveOpenCriticalBlockers(json);
  // SHIP-10 is an outward link with no readable priority — skipped
  // (fail-open for that key). SHIP-11 is the same face WITH a Highest
  // priority: it counts (fix round 13 — the reversed creation).
  assert.deepEqual(found.map((b) => b.key), ['SHIP-5', 'SHIP-6', 'SHIP-11']);
  // No summary is ever carried — the error names the key only (no leak).
  for (const b of found) {
    assert.equal(b.summary, '');
    assert.equal(b.critical, true);
    assert.equal(b.status, 'To Do');
  }
  assert.equal(found[0].priority, 'Highest');
  assert.equal(found[1].priority, 'Critical');
  assert.equal(found[2].priority, 'Highest');
});

test('liveOpenCriticalBlockers: dedupes, tolerates missing priority/status', () => {
  const json = linksJson([
    blockedByCrit('SHIP-5'),
    blockedByCrit('SHIP-5'),
    { type: { inward: 'is blocked by' }, inwardIssue: { key: 'SHIP-11', fields: { status: { name: 'To Do' } } } },
    { type: { inward: 'is blocked by' }, inwardIssue: { key: 'SHIP-12', fields: {} } },
  ]);
  assert.deepEqual(liveOpenCriticalBlockers(json).map((b) => b.key), ['SHIP-5']);
  assert.deepEqual(liveOpenCriticalBlockers({}), []);
  assert.deepEqual(liveOpenCriticalBlockers(linksJson([])), []);
});

test('decideShipGate: a discovered blocker (no summary) is named by key only', () => {
  const discovered = { key: 'SHIP-5', summary: '', priority: 'Highest', critical: true };
  const d = decideShipGate({
    mode: 'block',
    riskEntry: { blockers: [discovered], updatedAt: NOW },
    confirmedBlockers: ['SHIP-5'],
  });
  assert.equal(d.result, false);
  assert.match(d.errorMessage, /SHIP-5/);
  assert.doesNotMatch(d.errorMessage, /\(no summary\)/);
  assert.doesNotMatch(d.errorMessage, /Payment provider sandbox down/);
});

test('resolveGateMode: KVS first, property second, default last', () => {
  assert.equal(resolveGateMode('block', 'warn'), 'block');
  assert.equal(resolveGateMode(null, 'block'), 'block');
  assert.equal(resolveGateMode(null, null), 'warn');
});

// --- evaluateGateRead (fix round 12: the whole decision pipeline, pure) ---

test('evaluateGateRead: a confirmed cached blocker blocks; nothing discovered', () => {
  const json = linksJson([blockedByCrit('SHIP-5')]);
  const { decision, discovered } = evaluateGateRead({
    mode: 'block',
    riskEntry: freshEntry([crit('SHIP-5')]),
    issueJson: json,
  });
  assert.equal(decision.decision, 'block');
  assert.equal(decision.result, false);
  assert.deepEqual(decision.blockers, ['SHIP-5']);
  assert.deepEqual(discovered, []);
  assert.doesNotMatch(decision.errorMessage, /Payment provider sandbox down/);
});

test('evaluateGateRead: a never-cached blocker is discovered live and blocks', () => {
  const json = linksJson([blockedByCrit('SHIP-5')]);
  const { decision, discovered } = evaluateGateRead({ mode: 'block', riskEntry: null, issueJson: json });
  assert.equal(decision.decision, 'block');
  assert.equal(decision.result, false);
  assert.deepEqual(discovered, ['SHIP-5']);
});

test('evaluateGateRead: a cached blocker unlinked since is cleared and allows', () => {
  const json = linksJson([]);
  const { decision, discovered } = evaluateGateRead({
    mode: 'block',
    riskEntry: freshEntry([crit('SHIP-5')]),
    issueJson: json,
  });
  assert.equal(decision.decision, 'allow');
  assert.equal(decision.result, true);
  assert.deepEqual(discovered, []);
});

test('evaluateGateRead: note mode records the ship-with-blockers instead of refusing', () => {
  const json = linksJson([blockedByCrit('SHIP-5')]);
  const { decision } = evaluateGateRead({
    mode: 'note',
    riskEntry: freshEntry([crit('SHIP-5')]),
    issueJson: json,
  });
  assert.equal(decision.decision, 'note');
  assert.equal(decision.result, true);
  assert.deepEqual(decision.blockers, ['SHIP-5']);
});

test('evaluateGateRead: warn mode with a confirmed blocker warns; no blocker allows', () => {
  const blocked = evaluateGateRead({
    mode: 'warn',
    riskEntry: freshEntry([crit('SHIP-5')]),
    issueJson: linksJson([blockedByCrit('SHIP-5')]),
  });
  assert.equal(blocked.decision.decision, 'warn');
  assert.equal(blocked.decision.result, true);
  const clear = evaluateGateRead({ mode: 'block', riskEntry: null, issueJson: linksJson([]) });
  assert.equal(clear.decision.decision, 'allow');
  assert.equal(clear.decision.result, true);
});

// --- Link direction (fix round 13: the 4 Dec 2026 08:55 live finding) ---

test('evaluateGateRead: a reversed link (created from the bug side) still blocks', () => {
  // The epic's only link is an outward "blocks" link to SHIP-5 — the
  // same physical link created from the bug side. Before round 13 this
  // sailed through Block mode with decision "allow" and no error.
  const json = linksJson([blocksCrit('SHIP-5')]);
  const { decision, discovered } = evaluateGateRead({ mode: 'block', riskEntry: null, issueJson: json });
  assert.equal(decision.decision, 'block');
  assert.equal(decision.result, false);
  assert.deepEqual(decision.blockers, ['SHIP-5']);
  assert.deepEqual(discovered, ['SHIP-5']);
  assert.match(decision.errorMessage, /SHIP-5/);
});

test('evaluateGateRead: a reversed cached blocker is confirmed and blocks', () => {
  const json = linksJson([blocksCrit('SHIP-5', 'To Do', 'Critical')]);
  const { decision, discovered } = evaluateGateRead({
    mode: 'block',
    riskEntry: freshEntry([crit('SHIP-5')]),
    issueJson: json,
  });
  assert.equal(decision.decision, 'block');
  assert.equal(decision.result, false);
  assert.deepEqual(discovered, []);
});
