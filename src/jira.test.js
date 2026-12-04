// Unit tests for the assignee-load gap-fill helper (fix round 17,
// score stability) — run with `npm test` (node:test, no deps).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assigneesMissingLoad } from './jira.js';

const assignees = [
  { accountId: 'a1', displayName: 'Hasan' },
  { accountId: 'a2', displayName: 'Second' },
  { accountId: 'a3', displayName: 'Third' },
];

test('assigneesMissingLoad: returns only assignees with no load entry', () => {
  const missing = assigneesMissingLoad(assignees, [
    { accountId: 'a1', openCount: 12 },
    { accountId: 'a3', openCount: 2 },
  ]);
  assert.deepEqual(missing, [{ accountId: 'a2', displayName: 'Second' }]);
});

test('assigneesMissingLoad: an empty load means everyone is missing', () => {
  assert.deepEqual(assigneesMissingLoad(assignees, []), assignees);
});

test('assigneesMissingLoad: a full load means nobody is missing', () => {
  assert.deepEqual(
    assigneesMissingLoad(assignees, [
      { accountId: 'a1', openCount: 1 },
      { accountId: 'a2', openCount: 2 },
      { accountId: 'a3', openCount: 3 },
    ]),
    [],
  );
});

test('assigneesMissingLoad: assignees without an account id are ignored', () => {
  assert.deepEqual(
    assigneesMissingLoad([{ displayName: 'Nobody' }, ...assignees], [{ accountId: 'a1', openCount: 1 }]),
    [assignees[1], assignees[2]],
  );
});
