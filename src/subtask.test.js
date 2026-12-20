// Unit tests for the one-click refinement sub-task (src/subtask.js) —
// run with `npm test` (node:test, no deps). planRefinementSubtask is
// pure; executeRefinementSubtask is tested with stubbed Jira fns (no
// Forge calls) — the live path is verified by the MCP evidence
// (docs/evidence/), same as the cut in src/cut.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planRefinementSubtask, executeRefinementSubtask, subtaskCommentAdf, subtaskDescriptionAdf, refinementItemsOf, refinementSummary } from './subtask.js';

const child = (key, statusName = 'To Do', versions = []) => ({
  key,
  summary: `Child ${key}`,
  status: { name: statusName },
  versions,
});
const blocker = (key, statusName = 'To Do', priority = 'Highest') => ({
  key,
  summary: `Blocker ${key}`,
  status: { name: statusName },
  priority,
  url: `https://aldyfitry67.atlassian.net/browse/${key}`,
});

// A readiness read shaped like collectReadiness returns it: 10 children
// (3 open), 1 open Highest blocker, score 74. The engine's exact
// numbers: 100 − 6 (3/10 open children × 20) − 5 (one overloaded
// assignee, 12 open) − 15 (1 open blocker) = 74. Resolving the blocker
// alone is 74 → 89; resolving one child alone is 74 → 76 (open
// children 3→2: round(20×2/10) = 4); resolving both is 74 → 91.
const fakeReadiness = (overrides = {}) => ({
  ok: true,
  issueKey: 'SBOX-1',
  issue: { key: 'SBOX-1', summary: 'Sandbox epic', status: 'To Do' },
  readiness: { score: 74, band: 'Not ready' },
  input: {
    // Pinned clock: without it the fixture decays by calendar
    // (stale-activity -5 once 2026-12-06 is >14 days old).
    now: '2026-12-06T00:00:00Z',
    issue: { key: 'SBOX-1', summary: 'Sandbox epic', status: { name: 'To Do' }, duedate: null, updated: '2026-12-06T00:00:00Z', labels: [], components: [] },
    children: [
      child('SBOX-11'), child('SBOX-10'), child('SBOX-9'),
      child('SBOX-8', 'Done'), child('SBOX-7', 'Done'), child('SBOX-6', 'Done'),
      child('SBOX-5', 'Done'), child('SBOX-4', 'Done'), child('SBOX-3', 'Done'), child('SBOX-2', 'Done'),
    ],
    deferredChildren: [],
    blockers: [blocker('SBOX-40')],
    pullRequests: [],
    pages: [{ id: 'p1', title: 'Test plan', url: null, lastUpdated: '2026-12-06T00:00:00Z' }],
    assigneeLoad: [{ accountId: 'a1', displayName: 'Hasan Asgap', openCount: 12 }],
    comments: [],
    incidents: [],
    notes: [],
  },
  config: { projectKey: 'SBOX', weights: undefined, bands: undefined },
  ...overrides,
});

const SUBTASK_TYPES = [{ id: '10003', name: 'Sub-task' }];

test('refinementItemsOf returns open children + open blockers, deduped', () => {
  const items = refinementItemsOf(fakeReadiness());
  assert.deepEqual(items.map((i) => [i.key, i.kind]), [
    ['SBOX-11', 'child'], ['SBOX-10', 'child'], ['SBOX-9', 'child'], ['SBOX-40', 'blocker'],
  ]);
  assert.deepEqual(refinementItemsOf({ input: { children: [], blockers: [] } }), []);
});

test('planRefinementSubtask defaults to all open items; a child parents under itself', () => {
  const p = planRefinementSubtask(fakeReadiness(), SUBTASK_TYPES);
  assert.equal(p.ok, true);
  assert.equal(p.plan.subtaskTypeId, '10003');
  assert.equal(p.plan.subtaskTypeName, 'Sub-task');
  assert.equal(p.plan.beforeScore, 74);
  // Resolving all 4 items: open children 3→0 (−6 gone), blocker gone
  // (−15 gone) → 100 − 5 (overloaded assignee stays) = 95.
  assert.equal(p.plan.afterScore, 95);
  const childPlan = p.plan.subtasks.find((s) => s.itemKey === 'SBOX-11');
  assert.equal(childPlan.parentKey, 'SBOX-11');
  assert.equal(childPlan.parentIsEpic, false);
  assert.equal(childPlan.summary, 'Refine SBOX-11: Child SBOX-11');
  assert.equal(p.plan.warnsEpicParent, true);
});

test('planRefinementSubtask: a blocker parents under the epic and warns', () => {
  const p = planRefinementSubtask(fakeReadiness(), SUBTASK_TYPES, { itemKeys: ['SBOX-40'] });
  assert.equal(p.ok, true);
  assert.equal(p.plan.subtasks.length, 1);
  assert.equal(p.plan.subtasks[0].parentKey, 'SBOX-1');
  assert.equal(p.plan.subtasks[0].parentIsEpic, true);
  assert.equal(p.plan.warnsEpicParent, true);
  // The what-if plan for the blocker alone: 74 → 89.
  assert.equal(p.plan.afterScore, 89);
});

test('planRefinementSubtask: one child alone plans 74 → 76', () => {
  const p = planRefinementSubtask(fakeReadiness(), SUBTASK_TYPES, { itemKeys: ['SBOX-11'] });
  assert.equal(p.ok, true);
  assert.equal(p.plan.afterScore, 76);
  assert.equal(p.plan.warnsEpicParent, false);
});

test('planRefinementSubtask rejects keys that are not open items of the epic', () => {
  const p = planRefinementSubtask(fakeReadiness(), SUBTASK_TYPES, { itemKeys: ['SBOX-11', 'SHIP-5', 'SBOX-8'] });
  assert.equal(p.ok, false);
  assert.match(p.error, /SHIP-5/);
  assert.match(p.error, /SBOX-8/);
});

test('planRefinementSubtask refuses when the project has no sub-task issue type', () => {
  const p = planRefinementSubtask(fakeReadiness(), []);
  assert.equal(p.ok, false);
  assert.match(p.error, /no sub-task issue type/);
});

test('planRefinementSubtask errors when there is nothing open to refine', () => {
  const r = fakeReadiness();
  r.input.children = r.input.children.map((c) => ({ ...c, status: { name: 'Done' } }));
  r.input.blockers = [];
  const p = planRefinementSubtask(r, SUBTASK_TYPES);
  assert.equal(p.ok, false);
  assert.match(p.error, /no open child issues or blockers/);
});

test('refinementSummary caps at Jira’s 255-character summary limit', () => {
  const long = refinementSummary('SBOX-11', 'x'.repeat(300));
  assert.equal(long.length, 255);
  assert.ok(long.startsWith('Refine SBOX-11: '));
  assert.equal(refinementSummary('SBOX-11', ''), 'Refine SBOX-11');
});

test('subtaskDescriptionAdf states the what-if plan and that it changes no score', () => {
  const adf = subtaskDescriptionAdf({ issueKey: 'SBOX-1', itemKey: 'SBOX-40', kind: 'blocker', beforeScore: 74, afterScore: 89 });
  const text = JSON.stringify(adf);
  assert.match(text, /SBOX-40/);
  assert.match(text, /74 → 89/);
  assert.match(text, /changes no score/);
});

test('subtaskCommentAdf is key-only — no summaries leak into the audit comment', () => {
  const adf = subtaskCommentAdf({
    issueKey: 'SBOX-1',
    created: [{ key: 'SBOX-12', itemKey: 'SBOX-11' }],
    failed: [{ itemKey: 'SBOX-40', error: 'refused by Jira (400)' }],
  });
  const text = JSON.stringify(adf);
  assert.match(text, /SBOX-12/);
  assert.match(text, /SBOX-11/);
  assert.match(text, /SBOX-40/);
  assert.equal(text.includes('Child SBOX-11'), false);
  assert.equal(text.includes('Blocker SBOX-40'), false);
});

test('executeRefinementSubtask dry-run writes nothing and returns the plan', async () => {
  let writes = 0;
  const deps = {
    collectReadiness: async () => fakeReadiness(),
    listSubtaskIssueTypes: async () => ({ ok: true, subtaskTypes: SUBTASK_TYPES }),
    createIssue: async () => { writes++; return { ok: true, key: 'SBOX-12' }; },
    postAuditComment: async () => { writes++; return { ok: true, id: '1' }; },
  };
  const res = await executeRefinementSubtask({ issueKey: 'SBOX-1' }, deps);
  assert.equal(res.ok, true);
  assert.equal(res.dryRun, true);
  assert.equal(writes, 0);
  assert.equal(res.subtasks.length, 4);
});

test('executeRefinementSubtask without confirm returns the plan unexecuted', async () => {
  let writes = 0;
  const deps = {
    collectReadiness: async () => fakeReadiness(),
    listSubtaskIssueTypes: async () => ({ ok: true, subtaskTypes: SUBTASK_TYPES }),
    createIssue: async () => { writes++; return { ok: true, key: 'SBOX-12' }; },
    postAuditComment: async () => { writes++; return { ok: true, id: '1' }; },
  };
  const res = await executeRefinementSubtask({ issueKey: 'SBOX-1', dryRun: false }, deps);
  assert.equal(res.ok, true);
  assert.equal(res.executed, false);
  assert.equal(writes, 0);
});

test('executeRefinementSubtask executes: child-parented sub-task, score unchanged, comment posted', async () => {
  const calls = [];
  const deps = {
    collectReadiness: async () => fakeReadiness(),
    listSubtaskIssueTypes: async () => ({ ok: true, subtaskTypes: SUBTASK_TYPES }),
    createIssue: async (fields) => { calls.push(fields); return { ok: true, key: 'SBOX-12', id: '10100' }; },
    postAuditComment: async () => { calls.push('comment'); return { ok: true, id: '7' }; },
  };
  const res = await executeRefinementSubtask({ issueKey: 'SBOX-1', itemKeys: ['SBOX-11'], dryRun: false, confirm: true }, deps);
  assert.equal(res.ok, true);
  assert.equal(res.executed, true);
  assert.deepEqual(res.created.map((c) => c.key), ['SBOX-12']);
  assert.equal(res.created[0].parentKey, 'SBOX-11');
  assert.equal(res.afterScore, 74);
  assert.equal(res.commentPosted, true);
  assert.match(res.note, /Score unchanged/);
  // The create payload: project + parent + sub-task type id + summary.
  const fields = calls.find((c) => c !== 'comment');
  assert.deepEqual(fields.project, { key: 'SBOX' });
  assert.deepEqual(fields.parent, { key: 'SBOX-11' });
  assert.deepEqual(fields.issuetype, { id: '10003' });
  assert.equal(fields.summary, 'Refine SBOX-11: Child SBOX-11');
  assert.equal(fields.description.type, 'doc');
});

test('executeRefinementSubtask reports an epic-parented score drop honestly', async () => {
  let reads = 0;
  const afterReadiness = fakeReadiness();
  // The blocker sub-task under the epic is a new open child: 10→11
  // children, 3→4 open → open-children deduction round(20×4/11) = 7
  // (was 6), so the live score is 74 − 1 = 73. The tool must report
  // that drop, never the plan's 89.
  afterReadiness.readiness = { score: 73, band: 'Not ready' };
  const deps = {
    collectReadiness: async () => { reads++; return reads === 1 ? fakeReadiness() : afterReadiness; },
    listSubtaskIssueTypes: async () => ({ ok: true, subtaskTypes: SUBTASK_TYPES }),
    createIssue: async () => ({ ok: true, key: 'SBOX-13', id: '10101' }),
    postAuditComment: async () => ({ ok: true, id: '7' }),
  };
  const res = await executeRefinementSubtask({ issueKey: 'SBOX-1', itemKeys: ['SBOX-40'], dryRun: false, confirm: true }, deps);
  assert.equal(res.ok, true);
  assert.equal(res.created[0].parentKey, 'SBOX-1');
  assert.equal(res.afterScore, 73);
  assert.match(res.note, /74 → 73/);
  assert.match(res.note, /new open child/);
  assert.match(res.note, /what-if plan: 89/);
});

test('executeRefinementSubtask reports a partial failure honestly and keeps the created ones', async () => {
  const deps = {
    collectReadiness: async () => fakeReadiness(),
    listSubtaskIssueTypes: async () => ({ ok: true, subtaskTypes: SUBTASK_TYPES }),
    createIssue: async (fields) => (fields.parent.key === 'SBOX-10' ? { ok: false, status: 400, error: 'parent SBOX-10 refused the sub-task (400)' } : { ok: true, key: 'SBOX-12' }),
    postAuditComment: async () => ({ ok: true, id: '7' }),
  };
  const res = await executeRefinementSubtask({ issueKey: 'SBOX-1', itemKeys: ['SBOX-11', 'SBOX-10'], dryRun: false, confirm: true }, deps);
  assert.equal(res.ok, true);
  assert.equal(res.created.length, 1);
  assert.equal(res.failed.length, 1);
  assert.equal(res.failed[0].itemKey, 'SBOX-10');
  assert.match(res.note, /Partial/);
});

test('executeRefinementSubtask fails honestly when nothing could be created', async () => {
  const deps = {
    collectReadiness: async () => fakeReadiness(),
    listSubtaskIssueTypes: async () => ({ ok: true, subtaskTypes: SUBTASK_TYPES }),
    createIssue: async () => ({ ok: false, status: 400, error: 'sub-tasks under an epic are refused in team-managed projects (400)' }),
    postAuditComment: async () => { throw new Error('must not be called'); },
  };
  const res = await executeRefinementSubtask({ issueKey: 'SBOX-1', itemKeys: ['SBOX-40'], dryRun: false, confirm: true }, deps);
  assert.equal(res.ok, false);
  assert.match(res.error, /No sub-tasks were created/);
  assert.match(res.error, /team-managed/);
});
