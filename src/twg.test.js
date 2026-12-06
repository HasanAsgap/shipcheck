// Unit tests for assigneeTeamsFromGraph (fix round 14, P1-8) —
// run with `npm test` (node:test, no deps). The GraphQL call is stubbed
// via the injectable queryFn; the live path uses twgAll.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assigneeTeamsFromGraph, openReleaseWorkFromGraph } from './twg.js';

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

// Unit tests for openReleaseWorkFromGraph (fix round 12, P1-8) — the
// Teamwork Graph query "who has open work in this release". The GraphQL
// call is stubbed via the injectable queryFn; the live path uses twgAll.
const stubAssignedWork = (results) => async (opName, query, variables, field, maxPages) => {
  assert.equal(opName, 'assignedWork');
  assert.equal(field, 'atlassianUserAssignedJiraWorkItems');
  assert.match(query, /atlassianUserAssignedJiraWorkItems/);
  const accountId = String(variables.userId || '').split('/').pop();
  const r = results[accountId];
  if (r === undefined) return { ok: false, error: 'not found', nodes: [], complete: false };
  return r;
};

test('attributes only the release open keys, trims, uppercases, dedupes', async () => {
  const notes = [];
  const { openReleaseKeysByAccount: byAccount, failedAccountIds, error } = await openReleaseWorkFromGraph(
    ['a1', 'a2'],
    ['SHIP-5', 'SHIP-7'],
    notes,
    stubAssignedWork({
      a1: { ok: true, nodes: [{ key: 'ship-5' }, { key: 'SHIP-5' }, { key: 'SHIP-7' }, { key: 'OTHER-1' }, { key: 'SHIP-9' }, {}], complete: true },
      a2: { ok: true, nodes: [{ key: 'OTHER-2' }], complete: true },
    }),
  );
  assert.deepEqual(byAccount.get('a1'), ['SHIP-5', 'SHIP-7']);
  assert.deepEqual(byAccount.get('a2'), []);
  assert.deepEqual(failedAccountIds, []);
  assert.equal(error, null);
  assert.equal(notes.length, 0);
});

test('a failed read leaves that account out, carries the error, pushes one note', async () => {
  const notes = [];
  const { openReleaseKeysByAccount: byAccount, failedAccountIds, error } = await openReleaseWorkFromGraph(
    ['a1', 'a2'],
    ['SHIP-5'],
    notes,
    stubAssignedWork({
      a1: { ok: true, nodes: [{ key: 'SHIP-5' }], complete: true },
      a2: { ok: false, error: 'User is not permitted to query this organization', nodes: [], complete: false },
    }),
  );
  assert.deepEqual(byAccount.get('a1'), ['SHIP-5']);
  assert.equal(byAccount.has('a2'), false);
  assert.deepEqual(failedAccountIds, ['a2']);
  assert.equal(error, 'User is not permitted to query this organization');
  assert.equal(notes.length, 1);
  assert.match(notes[0], /could not read assigned work for 1 person/i);
  assert.match(notes[0], /not permitted to query this organization/);
  assert.match(notes[0], /unknown, not empty/i);
});

test('a truncated page counts as a failure, not a partial list', async () => {
  const notes = [];
  const { openReleaseKeysByAccount: byAccount, failedAccountIds, error } = await openReleaseWorkFromGraph(
    ['a1'],
    ['SHIP-5'],
    notes,
    stubAssignedWork({
      a1: { ok: true, nodes: [{ key: 'SHIP-5' }], complete: false, error: 'stopped-after-max-pages' },
    }),
  );
  assert.equal(byAccount.has('a1'), false);
  assert.deepEqual(failedAccountIds, ['a1']);
  assert.equal(error, 'stopped-after-max-pages');
  assert.equal(notes.length, 1);
});

test('empty account list returns an empty map and no note', async () => {
  const notes = [];
  const { openReleaseKeysByAccount: byAccount, failedAccountIds, error } = await openReleaseWorkFromGraph(
    [],
    ['SHIP-5'],
    notes,
    stubAssignedWork({}),
  );
  assert.equal(byAccount.size, 0);
  assert.deepEqual(failedAccountIds, []);
  assert.equal(error, null);
  assert.equal(notes.length, 0);
});

test('no open release keys means every read succeeds with an empty list', async () => {
  const notes = [];
  const { openReleaseKeysByAccount: byAccount, failedAccountIds, error } = await openReleaseWorkFromGraph(
    ['a1'],
    [],
    notes,
    stubAssignedWork({
      a1: { ok: true, nodes: [{ key: 'OTHER-1' }], complete: true },
    }),
  );
  assert.deepEqual(byAccount.get('a1'), []);
  assert.deepEqual(failedAccountIds, []);
  assert.equal(error, null);
  assert.equal(notes.length, 0);
});
