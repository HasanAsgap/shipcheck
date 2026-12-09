// Unit tests for second-person approval (src/reviewer.js) — run with
// `npm test` (node:test, no deps). The Forge KVS is replaced by a
// Map-backed stub; the real KVS is exercised only after deploy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gateReviewerKey,
  gateApprovalKey,
  REVIEWER_PROPERTY_KEY,
  parseReviewerFlag,
  readReviewerEnabled,
  getReviewerEnabled,
  saveReviewerEnabled,
  parseApproval,
  buildApproval,
  suggestReviewers,
  getApproval,
  saveApproval,
  isApprovalValid,
  applyReviewer,
} from './reviewer.js';
import { getGovEvents } from './govlog.js';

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

const approval = (over = {}) => ({
  reviewerAccountId: '712020:reviewer-1',
  reviewerName: 'Second Reviewer',
  score: 64,
  band: 'At risk',
  criticalBlockers: ['SHIP-5'],
  approvedAt: Date.now(),
  ...over,
});

test('gateReviewerKey / gateApprovalKey namespace per project / issue', () => {
  assert.equal(gateReviewerKey('ship'), 'gate-reviewer:SHIP');
  assert.equal(gateApprovalKey('ship-1'), 'gate-approval:SHIP-1');
  assert.notEqual(gateReviewerKey('SHIP'), gateApprovalKey('SHIP'));
});

test('Reviewer is disabled by default; toggle round-trips; broken store reads as disabled', async () => {
  const s = store();
  assert.equal(await getReviewerEnabled('SHIP', s), false);
  const saved = await saveReviewerEnabled('SHIP', true, s);
  assert.equal(saved.ok, true);
  assert.equal(saved.enabled, true);
  assert.equal(await getReviewerEnabled('SHIP', s), true);
  await saveReviewerEnabled('SHIP', false, s);
  assert.equal(await getReviewerEnabled('SHIP', s), false);
  assert.equal(await getReviewerEnabled('SHIP', brokenStore), false);
  // A truthy non-boolean does not enable it; only an explicit true does.
  await s.set(gateReviewerKey('SHIP'), { enabled: 'yes' });
  assert.equal(await getReviewerEnabled('SHIP', s), false);
});

test('saveReviewerEnabled reports a broken store instead of throwing', async () => {
  const r = await saveReviewerEnabled('SHIP', true, brokenStore);
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /Could not save/);
});

test('parseApproval normalizes, upper-cases + dedupes blocker keys, rejects no-approver', () => {
  const p = parseApproval(approval({ criticalBlockers: ['ship-5', 'SHIP-5', ' ship-6 '] }));
  assert.equal(p.reviewerAccountId, '712020:reviewer-1');
  assert.deepEqual(p.criticalBlockers, ['SHIP-5', 'SHIP-6']);
  assert.equal(parseApproval(null), null);
  assert.equal(parseApproval({}), null);
  assert.equal(parseApproval({ reviewerAccountId: '   ' }), null);
  assert.equal(parseApproval({ reviewerAccountId: 'abc', score: 'high' }).score, null);
});

test('buildApproval requires an approver; a missing name falls back to a human label, never the raw account id (fix ronde 17)', () => {
  const bad = buildApproval({ reviewerAccountId: '  ' });
  assert.equal(bad.ok, false);
  const built = buildApproval({ reviewerAccountId: 'abc', score: 70, band: 'Ready', criticalBlockers: ['ship-9'] });
  assert.equal(built.ok, true);
  assert.equal(built.approval.reviewerName, 'the reviewer');
  assert.notEqual(built.approval.reviewerName, 'abc');
  assert.deepEqual(built.approval.criticalBlockers, ['SHIP-9']);
  assert.equal(typeof built.approval.approvedAt, 'number');
});

test('getApproval / saveApproval round-trip; per-issue isolation; broken store', async () => {
  const s = store();
  assert.equal(await getApproval('SHIP-1', s), null);
  const saved = await saveApproval('SHIP-1', approval(), s);
  assert.equal(saved.ok, true);
  assert.equal(saved.approval.reviewerAccountId, '712020:reviewer-1');
  const back = await getApproval('SHIP-1', s);
  assert.equal(back.score, 64);
  assert.deepEqual(back.criticalBlockers, ['SHIP-5']);
  assert.equal(await getApproval('SHIP-2', s), null);
  // Overwriting replaces the approval (re-approval allowed anytime).
  await saveApproval('SHIP-1', approval({ reviewerAccountId: '712020:reviewer-2', score: 70 }), s);
  assert.equal((await getApproval('SHIP-1', s)).reviewerAccountId, '712020:reviewer-2');
  assert.equal(await getApproval('SHIP-1', brokenStore), null);
  assert.equal((await saveApproval('SHIP-1', approval(), brokenStore)).ok, false);
});

// --- Validity (the expiry rules) ------------------------------------------

const validArgs = (over = {}) => ({
  approval: approval(),
  assigneeAccountId: '712020:assignee-1',
  effectiveCriticalKeys: ['SHIP-5'],
  currentScore: 64,
  ...over,
});

test('isApprovalValid: happy path — second person, same blockers, score held', () => {
  assert.deepEqual(isApprovalValid(validArgs()), { valid: true, reason: 'valid' });
});

test('isApprovalValid: no approval stored', () => {
  assert.deepEqual(isApprovalValid(validArgs({ approval: null })), { valid: false, reason: 'no-approval' });
  assert.deepEqual(isApprovalValid(validArgs({ approval: {} })), { valid: false, reason: 'no-approval' });
});

test('isApprovalValid: the assignee cannot approve their own epic', () => {
  assert.deepEqual(
    isApprovalValid(validArgs({ assigneeAccountId: '712020:reviewer-1' })),
    { valid: false, reason: 'reviewer-is-assignee' },
  );
  // Unassigned epic: anyone counts as a second person (nobody to be
  // second to), so the approval stands.
  assert.deepEqual(isApprovalValid(validArgs({ assigneeAccountId: null })), { valid: true, reason: 'valid' });
});

test('isApprovalValid: a NEW critical blocker since approval expires it', () => {
  assert.deepEqual(
    isApprovalValid(validArgs({ effectiveCriticalKeys: ['SHIP-5', 'SHIP-6'] })),
    { valid: false, reason: 'new-blockers' },
  );
  // Fewer blockers than at approval time is fine (risk went down).
  assert.deepEqual(isApprovalValid(validArgs({ effectiveCriticalKeys: [] })), { valid: true, reason: 'valid' });
});

test('isApprovalValid: a score drop since approval expires it; a rise does not', () => {
  assert.deepEqual(isApprovalValid(validArgs({ currentScore: 63 })), { valid: false, reason: 'score-dropped' });
  assert.deepEqual(isApprovalValid(validArgs({ currentScore: 70 })), { valid: true, reason: 'valid' });
  // Unknown current score: the score check is skipped, the blocker-set
  // check still decides (never fail-closed on missing data).
  assert.deepEqual(isApprovalValid(validArgs({ currentScore: null })), { valid: true, reason: 'valid' });
});

// --- applyReviewer (the gate override) ------------------------------------

test('applyReviewer: a valid approval turns a block into reviewer-approved', () => {
  const block = { result: false, decision: 'block', blockers: ['SHIP-5'], errorMessage: 'ShipCheck: SHIP-5 still blocks this release.' };
  const { decision, approvalCheck } = applyReviewer({
    decision: block,
    enabled: true,
    ...validArgs(),
  });
  assert.equal(decision.result, true);
  assert.equal(decision.decision, 'reviewer-approved');
  assert.deepEqual(decision.blockers, ['SHIP-5']);
  assert.equal(decision.errorMessage, undefined);
  assert.deepEqual(approvalCheck, { valid: true, reason: 'valid' });
});

test('applyReviewer: an expired approval keeps the block, and says why', () => {
  const block = { result: false, decision: 'block', blockers: ['SHIP-5'], errorMessage: 'ShipCheck: SHIP-5 still blocks this release.' };
  const { decision, approvalCheck } = applyReviewer({
    decision: block,
    enabled: true,
    ...validArgs({ currentScore: 40 }),
  });
  assert.equal(decision, block);
  assert.deepEqual(approvalCheck, { valid: false, reason: 'score-dropped' });
});

test('applyReviewer: disabled Reviewer never consults the approval; non-block decisions pass through', () => {
  const block = { result: false, decision: 'block', blockers: ['SHIP-5'] };
  const off = applyReviewer({ decision: block, enabled: false, ...validArgs() });
  assert.equal(off.decision, block);
  assert.equal(off.approvalCheck, null);
  const note = { result: true, decision: 'note', blockers: ['SHIP-5'] };
  const noted = applyReviewer({ decision: note, enabled: true, ...validArgs() });
  assert.equal(noted.decision, note);
  assert.equal(noted.approvalCheck, null);
});

// --- suggestReviewers: the Teamwork Graph people-context payoff (fix round 19) ----

const comments = [
  { createdAt: '2026-11-25T10:00:00.000Z', authorName: 'Ana', authorAccountId: 'a1' },
  { createdAt: '2026-11-24T10:00:00.000Z', authorName: 'Bo', authorAccountId: 'a2' },
  { createdAt: '2026-11-23T10:00:00.000Z', authorName: 'Cy', authorAccountId: 'a3' },
];
const people = [
  { accountId: 'a1', displayName: 'Ana', openCount: 2, teamNames: ['Checkout'] },
  { accountId: 'a4', displayName: 'Dee', openCount: 5, teamNames: [] },
  { accountId: 'a5', displayName: 'Eli', openCount: 0, teamNames: ['Platform'] },
];

test('suggestReviewers: recent commenters first (Teamwork Graph), then loaded assignees', () => {
  const r = suggestReviewers({ issueKey: 'SHIP-1', comments, people, assigneeAccountId: 'a9', excludeAccountIds: [] });
  assert.deepEqual(r.map((s) => s.accountId), ['a1', 'a2', 'a3', 'a4', 'a5']);
  assert.equal(r[0].source, 'teamwork-graph-comment');
  assert.match(r[0].reason, /commented on SHIP-1/);
  assert.deepEqual(r[0].teamNames, ['Checkout']);
  assert.equal(r[0].openCount, 2);
  assert.equal(r[3].source, 'jira-assignee');
  assert.match(r[3].reason, /holds 5 open items/);
  assert.match(r[4].reason, /assigned to this epic/);
});

test('suggestReviewers: the epic assignee and the caller are excluded, a person appears once', () => {
  const r = suggestReviewers({ issueKey: 'SHIP-1', comments, people, assigneeAccountId: 'a1', excludeAccountIds: ['a2'] });
  assert.deepEqual(r.map((s) => s.accountId), ['a3', 'a4', 'a5']);
});

test('suggestReviewers: comments without an account id are skipped, result caps at 5', () => {
  const many = Array.from({ length: 8 }, (_, i) => ({
    createdAt: `2026-11-2${i % 10}T10:00:00.000Z`,
    authorName: `P${i}`,
    authorAccountId: `p${i}`,
  }));
  many.push({ createdAt: '2026-11-25T10:00:00.000Z', authorName: 'NoId', authorAccountId: null });
  const r = suggestReviewers({ issueKey: 'SHIP-1', comments: many, people: [], assigneeAccountId: null, excludeAccountIds: [] });
  assert.equal(r.length, 5);
  assert.ok(r.every((s) => s.accountId.startsWith('p')));
});

test('suggestReviewers: no comments and no people returns an empty list', () => {
  assert.deepEqual(suggestReviewers({ issueKey: 'SHIP-1', comments: [], people: [], assigneeAccountId: null, excludeAccountIds: [] }), []);
  assert.deepEqual(suggestReviewers({ issueKey: 'SHIP-1', comments: null, people: null, assigneeAccountId: null, excludeAccountIds: null }), []);
});

// --- Governance log wiring (fix round 20) ------------------------------

test('saveApproval appends an approval event to the issue log', async () => {
  const s = store();
  const saved = await saveApproval('SHIP-1', approval(), s);
  assert.equal(saved.ok, true);
  const events = await getGovEvents('issue', 'SHIP-1', s);
  assert.equal(events.length, 1);
  assert.equal(events[0].kind, 'approval');
  assert.equal(events[0].reviewerName, 'Second Reviewer');
  assert.equal(events[0].score, 64);
  // The approval record itself is untouched by the log wiring.
  assert.equal((await getApproval('SHIP-1', s)).reviewerName, 'Second Reviewer');
});

test('saveReviewerEnabled appends a reviewer-toggle event to the project log', async () => {
  const s = store();
  assert.equal((await saveReviewerEnabled('SHIP', true, s)).ok, true);
  assert.equal((await saveReviewerEnabled('SHIP', false, s)).ok, true);
  const events = await getGovEvents('project', 'SHIP', s);
  assert.equal(events.length, 2);
  assert.equal(events[0].kind, 'reviewer-toggle');
  assert.equal(events[0].enabled, true);
  assert.equal(events[1].enabled, false);
});

// --- Reviewer flag: project-property mirror (fix round 23) -------------

test('REVIEWER_PROPERTY_KEY is the cross-install mirror key', () => {
  assert.equal(REVIEWER_PROPERTY_KEY, 'shipcheck-reviewer');
  assert.notEqual(REVIEWER_PROPERTY_KEY, gateReviewerKey('SHIP'));
});

test('parseReviewerFlag accepts the object shape + bare booleans, rejects the rest', () => {
  assert.equal(parseReviewerFlag({ enabled: true, updatedAt: 1 }), true);
  assert.equal(parseReviewerFlag({ enabled: false }), false);
  assert.equal(parseReviewerFlag(true), true);
  assert.equal(parseReviewerFlag(false), false);
  assert.equal(parseReviewerFlag(null), null);
  assert.equal(parseReviewerFlag(undefined), null);
  assert.equal(parseReviewerFlag({ enabled: 'yes' }), false);
  assert.equal(parseReviewerFlag('yes'), null);
});

test('readReviewerEnabled: KVS wins; property decides when KVS is empty; defaults when both are', async () => {
  const s = store();
  // Nothing anywhere → off, source defaults.
  assert.deepEqual(await readReviewerEnabled('SHIP', s, { fetchProperty: async () => null }), { enabled: false, source: 'defaults' });
  // Property only → on, source property.
  assert.deepEqual(await readReviewerEnabled('SHIP', s, { fetchProperty: async () => ({ enabled: true, updatedAt: 1 }) }), { enabled: true, source: 'property' });
  // The Jira {key, value} wrapper is unwrapped (defense in depth).
  assert.deepEqual(await readReviewerEnabled('SHIP', s, { fetchProperty: async () => ({ key: 'shipcheck-reviewer', value: { enabled: true } }) }), { enabled: true, source: 'property' });
  // KVS wins over the property, either way round.
  await s.set(gateReviewerKey('SHIP'), { enabled: false, updatedAt: 1 });
  assert.deepEqual(await readReviewerEnabled('SHIP', s, { fetchProperty: async () => ({ enabled: true }) }), { enabled: false, source: 'kvs' });
  await s.set(gateReviewerKey('SHIP'), { enabled: true, updatedAt: 1 });
  assert.deepEqual(await readReviewerEnabled('SHIP', s, { fetchProperty: async () => ({ enabled: false }) }), { enabled: true, source: 'kvs' });
  // A broken KVS falls through to the property instead of reading as disabled.
  assert.deepEqual(await readReviewerEnabled('SHIP', brokenStore, { fetchProperty: async () => ({ enabled: true }) }), { enabled: true, source: 'property' });
  // A throwing fetchProperty falls through to the next source, never throws.
  assert.deepEqual(await readReviewerEnabled('SHIP', s, { fetchProperty: async () => { throw new Error('jira down'); } }), { enabled: true, source: 'kvs' });
  const empty = store();
  assert.deepEqual(await readReviewerEnabled('SHIP', empty, { fetchProperty: async () => { throw new Error('jira down'); } }), { enabled: false, source: 'defaults' });
});

test('getReviewerEnabled sees the property through opts.fetchProperty', async () => {
  const s = store();
  assert.equal(await getReviewerEnabled('SHIP', s, { fetchProperty: async () => ({ enabled: true }) }), true);
  assert.equal(await getReviewerEnabled('SHIP', s), false);
});

test('saveReviewerEnabled mirrors to the property and reports the mirror', async () => {
  const s = store();
  const mirrored = [];
  const putProperty = async (key, value) => { mirrored.push([key, value]); return { ok: true }; };
  const saved = await saveReviewerEnabled('SHIP', true, s, { putProperty });
  assert.equal(saved.ok, true);
  assert.equal(saved.enabled, true);
  assert.deepEqual(saved.mirror, { ok: true, via: 'user' });
  assert.equal(mirrored.length, 1);
  assert.equal(mirrored[0][0], 'SHIP');
  assert.equal(mirrored[0][1].enabled, true);
  assert.equal(typeof mirrored[0][1].updatedAt, 'number');
  // KVS still holds the same value (the panel's truth).
  assert.equal(await getReviewerEnabled('SHIP', s), true);
  // A failing mirror does NOT fail the save — it is reported.
  // Fix round 25: the failure names which identity failed + the status.
  const failing = async () => ({ ok: false, error: 'Project property write failed (403).' });
  const saved2 = await saveReviewerEnabled('SHIP', false, s, { putProperty: failing });
  assert.equal(saved2.ok, true);
  assert.equal(saved2.enabled, false);
  assert.deepEqual(saved2.mirror, { ok: false, error: 'Project property write failed (403).', identity: null, status: 0 });
  // A throwing mirror is reported the same way.
  const throwing = async () => { throw new Error('no user context'); };
  const saved3 = await saveReviewerEnabled('SHIP', true, s, { putProperty: throwing });
  assert.equal(saved3.ok, true);
  assert.match(saved3.mirror.error, /no user context/);
  // A mirror that reports via:'app' (fix round 24 fallback) passes it through.
  const viaApp = async () => ({ ok: true, via: 'app' });
  const saved5 = await saveReviewerEnabled('SHIP', true, s, { putProperty: viaApp });
  assert.equal(saved5.ok, true);
  assert.deepEqual(saved5.mirror, { ok: true, via: 'app' });
  // Fix round 25: a failing mirror passes through WHICH identity failed.
  const failingApp = async () => ({ ok: false, error: 'Project property write failed (401 as app).', identity: 'app', status: 401 });
  const saved6 = await saveReviewerEnabled('SHIP', true, s, { putProperty: failingApp });
  assert.equal(saved6.ok, true);
  assert.deepEqual(saved6.mirror, { ok: false, error: 'Project property write failed (401 as app).', identity: 'app', status: 401 });
  // No putProperty at all → mirror null, KVS-only (pre-round-23 behavior).
  const saved4 = await saveReviewerEnabled('SHIP', false, s);
  assert.equal(saved4.ok, true);
  assert.equal(saved4.mirror, null);
});
