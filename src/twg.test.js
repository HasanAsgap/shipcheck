// Unit tests for assigneeTeamsFromGraph (fix round 14, P1-8) —
// run with `npm test` (node:test, no deps). The GraphQL call is stubbed
// via the injectable queryFn; the live path uses twgAll.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assigneeTeamsFromGraph } from './twg.js';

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
  const { teamsByAccount: teams, failedAccountIds } = await assigneeTeamsFromGraph(
    ['a1', 'a2'],
    notes,
    stubQuery({
      a1: { ok: true, nodes: [{ displayName: 'Checkout' }, { displayName: 'Checkout' }, { displayName: 'Payments' }], complete: true },
      a2: { ok: true, nodes: [{ displayName: 'Platform' }], complete: true },
    }),
  );
  assert.deepEqual(teams.get('a1'), ['Checkout', 'Payments']);
  assert.deepEqual(teams.get('a2'), ['Platform']);
  assert.deepEqual(failedAccountIds, []);
  assert.equal(notes.length, 0);
});

test('accepts name and wrapped team shapes too', async () => {
  const notes = [];
  const { teamsByAccount: teams, failedAccountIds } = await assigneeTeamsFromGraph(
    ['a1'],
    notes,
    stubQuery({
      a1: { ok: true, nodes: [{ name: 'Alpha' }, { team: { displayName: 'Beta' } }, { team: { name: 'Gamma' } }, {}], complete: true },
    }),
  );
  assert.deepEqual(teams.get('a1'), ['Alpha', 'Beta', 'Gamma']);
  assert.deepEqual(failedAccountIds, []);
  assert.equal(notes.length, 0);
});

test('a failed read leaves that account out and pushes exactly one note', async () => {
  const notes = [];
  const { teamsByAccount: teams, failedAccountIds } = await assigneeTeamsFromGraph(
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
  // Fix round 21: the caller must know exactly which accounts failed,
  // so the panel can print "team unknown" only for those — not for a
  // person whose read succeeded and found no team.
  assert.deepEqual(failedAccountIds, ['a2', 'a3']);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /could not read team membership for 2 people/i);
});

test('empty account list returns an empty map and no note', async () => {
  const notes = [];
  const { teamsByAccount: teams, failedAccountIds } = await assigneeTeamsFromGraph([], notes, stubQuery({}));
  assert.equal(teams.size, 0);
  assert.deepEqual(failedAccountIds, []);
  assert.equal(notes.length, 0);
});
