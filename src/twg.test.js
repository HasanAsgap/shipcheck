// Unit tests for assigneeTeamsFromGraph (fix round 14, P1-8) —
// run with `npm test` (node:test, no deps). The GraphQL call is stubbed
// via the injectable queryFn; the live path uses twgAll.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assigneeTeamsFromGraph, assigneeLoadFromGraph } from './twg.js';

const stubQuery = (results) => async (opName, query, variables, field, maxPages) => {
  assert.equal(opName, 'userTeams');
  assert.equal(field, 'atlassianUserInTeams');
  const accountId = String(variables.userId || '').split('/').pop();
  const r = results[accountId];
  if (r === undefined) return { ok: false, error: 'not found', nodes: [], complete: false };
  return r;
};

test('maps team displayNames per account, dedupes, isolates accounts', async () => {
  const notes = [];
  const teams = await assigneeTeamsFromGraph(
    ['a1', 'a2'],
    notes,
    stubQuery({
      a1: { ok: true, nodes: [{ displayName: 'Checkout' }, { displayName: 'Checkout' }, { displayName: 'Payments' }], complete: true },
      a2: { ok: true, nodes: [{ displayName: 'Platform' }], complete: true },
    }),
  );
  assert.deepEqual(teams.get('a1'), ['Checkout', 'Payments']);
  assert.deepEqual(teams.get('a2'), ['Platform']);
  assert.equal(notes.length, 0);
});

test('accepts name and wrapped team shapes too', async () => {
  const notes = [];
  const teams = await assigneeTeamsFromGraph(
    ['a1'],
    notes,
    stubQuery({
      a1: { ok: true, nodes: [{ name: 'Alpha' }, { team: { displayName: 'Beta' } }, { team: { name: 'Gamma' } }, {}], complete: true },
    }),
  );
  assert.deepEqual(teams.get('a1'), ['Alpha', 'Beta', 'Gamma']);
  assert.equal(notes.length, 0);
});

test('a failed read leaves that account out and pushes exactly one note', async () => {
  const notes = [];
  const teams = await assigneeTeamsFromGraph(
    ['a1', 'a2', 'a3'],
    notes,
    stubQuery({
      a1: { ok: true, nodes: [{ displayName: 'Checkout' }], complete: true },
      a2: { ok: false, error: 'boom', nodes: [], complete: false },
      a3: { ok: false, error: 'boom', nodes: [], complete: false },
    }),
  );
  assert.deepEqual(teams.get('a1'), ['Checkout']);
  assert.equal(teams.has('a2'), false);
  assert.equal(teams.has('a3'), false);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /could not read team membership for 2 people/i);
});

test('empty account list returns an empty map and no note', async () => {
  const notes = [];
  const teams = await assigneeTeamsFromGraph([], notes, stubQuery({}));
  assert.equal(teams.size, 0);
  assert.equal(notes.length, 0);
});

// --- Fix round 17: score stability — an incomplete assigned-work
// read is never scored from its truncated window. ---

const stubGraph = (results) => async (opName, query, variables, field, maxPages) => {
  assert.equal(opName, 'assignedWork');
  assert.equal(field, 'atlassianUserAssignedJiraWorkItems');
  const accountId = String(variables.userId || '').split('/').pop();
  const r = results[accountId];
  if (r === undefined) return { ok: false, error: 'not found', nodes: [], complete: false };
  return r;
};

const workNode = (statusName) => ({ key: 'X-1', summary: 's', status: { name: statusName } });
const openNodes = (n) => Array.from({ length: n }, () => workNode('In Progress'));
const doneNodes = (n) => Array.from({ length: n }, () => workNode('Done'));

test('assigneeLoadFromGraph: a complete read counts open items only', async () => {
  const notes = [];
  const { load } = await assigneeLoadFromGraph(
    [{ accountId: 'a1', displayName: 'Hasan' }],
    notes,
    stubGraph({
      a1: { ok: true, nodes: [...openNodes(9), ...doneNodes(3)], complete: true },
    }),
  );
  assert.deepEqual(load, [{ accountId: 'a1', displayName: 'Hasan', openCount: 9 }]);
  assert.equal(notes.length, 0);
});

test('assigneeLoadFromGraph: an incomplete read is skipped, never scored (round 17)', async () => {
  const notes = [];
  // 9 open items in the partial window would cross the >8 overload
  // line — but the window is truncated, so the count is not evidence.
  const { load } = await assigneeLoadFromGraph(
    [{ accountId: 'a1', displayName: 'Hasan' }],
    notes,
    stubGraph({
      a1: { ok: true, nodes: [...openNodes(9), ...doneNodes(16)], complete: false },
    }),
  );
  assert.deepEqual(load, []);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /incomplete/i);
  assert.match(notes[0], /JQL fallback/i);
});

test('assigneeLoadFromGraph: a failed read leaves that account out, keeps the others', async () => {
  const notes = [];
  const { load } = await assigneeLoadFromGraph(
    [
      { accountId: 'a1', displayName: 'Hasan' },
      { accountId: 'a2', displayName: 'Second' },
    ],
    notes,
    stubGraph({
      a1: { ok: false, error: 'boom', nodes: [], complete: false },
      a2: { ok: true, nodes: [...openNodes(2)], complete: true },
    }),
  );
  assert.deepEqual(load, [{ accountId: 'a2', displayName: 'Second', openCount: 2 }]);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /could not read assigned work for Hasan/i);
});
