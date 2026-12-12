// Unit tests for the MCP response mappers (src/actions.js) — run with
// `npm test` (node:test, no deps). Only the PURE mappers are tested here;
// the actions themselves call collectReadiness (Forge) and are verified
// live instead (docs/evidence/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compactReadiness, blockersResponse, missingResponse, releaseReadinessResponse, criticalBlockerKeys, cutResponse, subtaskResponse, resolveRequestDisplayNames, resolveNoArgReviewerOrPending } from './actions.js';

const SITE = 'https://aldyfitry67.atlassian.net';
const fakeR = {
  issueKey: 'SHIP-1',
  identity: 'user',
  issue: { key: 'SHIP-1', summary: 'Payment provider sandbox migration', status: 'Backlog' },
  readiness: {
    score: 49,
    band: 'Not ready',
    gates: [
      {
        id: 'critical-blocker',
        title: '1 critical blocker open',
        detail: 'SHIP-5: Payment provider sandbox down',
        url: `${SITE}/browse/SHIP-5`,
        blockers: [{ key: 'SHIP-5', summary: 'Payment provider sandbox down', url: `${SITE}/browse/SHIP-5` }],
      },
    ],
    findings: [
      { id: 'open-blockers', severity: 'blocker', title: '1 open blocker', detail: 'SHIP-5: Payment provider sandbox down', url: `${SITE}/browse/SHIP-5`, action: 'Resolve or re-scope SHIP-5 before shipping.' },
      { id: 'due-overdue', severity: 'blocker', title: 'Due date passed (2026-11-20)', detail: 'Was due 14 day(s) ago and is still open.', url: `${SITE}/browse/SHIP-1`, action: 'Re-plan the date or cut scope to meet it.' },
      { id: 'no-test-evidence', severity: 'medium', title: 'No test evidence linked', detail: 'No child issue or page mentions testing/QA.', url: `${SITE}/browse/SHIP-1`, action: 'Add a test plan or link the test results.' },
    ],
    counts: { children: 3, openChildren: 2, openBlockers: 1, openPullRequests: 0, prsFromRemoteLinks: 0, prsUnknown: false, linkedPages: 1 },
    notes: ['1 PR(s) read live from the GitHub API.'],
  },
  input: {
    blockers: [
      { key: 'SHIP-5', summary: 'Payment provider sandbox down', status: { name: 'To Do' }, priority: 'Highest', url: `${SITE}/browse/SHIP-5` },
      { key: 'SHIP-9', summary: 'Old blocker, resolved', status: { name: 'Done' }, priority: 'High', url: `${SITE}/browse/SHIP-9` },
    ],
  },
  source: 'twg+jira',
  goals: [{ name: 'Ship v2.4' }],
};

test('blockersResponse returns the FULL contract — key, summary, status, priority, url', () => {
  const r = blockersResponse(fakeR);
  assert.equal(r.issueKey, 'SHIP-1');
  assert.equal(r.score, 49);
  assert.equal(r.band, 'Not ready');
  assert.equal(r.openBlockerCount, 1);
  assert.equal(r.identity, 'user');
  assert.deepEqual(r.blockers, [
    { key: 'SHIP-5', summary: 'Payment provider sandbox down', status: 'To Do', priority: 'Highest', url: `${SITE}/browse/SHIP-5` },
    { key: 'SHIP-9', summary: 'Old blocker, resolved', status: 'Done', priority: 'High', url: `${SITE}/browse/SHIP-9` },
  ]);
  // The old shape ({title, detail, action}) is gone.
  assert.equal('title' in r.blockers[0], false);
  assert.equal('detail' in r.blockers[0], false);
  assert.equal('action' in r.blockers[0], false);
});

test('blockersResponse tolerates a missing input (no blockers linked)', () => {
  const r = blockersResponse({ ...fakeR, input: undefined, readiness: { ...fakeR.readiness, counts: { ...fakeR.readiness.counts, openBlockers: 0 } } });
  assert.deepEqual(r.blockers, []);
  assert.equal(r.openBlockerCount, 0);
  assert.deepEqual(r.incidents, []);
  assert.equal(r.openIncidentCount, 0);
});

// --- Colliding SEV-1/2 incidents in list-blockers (fix round 12) ----

const fakeRWithIncidents = {
  ...fakeR,
  readiness: {
    ...fakeR.readiness,
    incidents: [
      { key: 'SHIP-50', summary: 'SEV-1 incident', severity: 'SEV-1', status: 'In Progress', components: ['checkout'], labels: ['sev-1'], url: `${SITE}/browse/SHIP-50` },
      { key: 'SHIP-51', summary: 'SEV-2 incident', severity: 'SEV-2', status: 'In Progress', components: [], labels: ['sev-2', 'payments'], url: `${SITE}/browse/SHIP-51` },
    ],
  },
};

test('blockersResponse lists the colliding SEV-1/2 incidents beside the blockers', () => {
  const r = blockersResponse(fakeRWithIncidents);
  assert.equal(r.openIncidentCount, 2);
  assert.deepEqual(r.incidents, [
    { key: 'SHIP-50', summary: 'SEV-1 incident', severity: 'SEV-1', status: 'In Progress', components: ['checkout'], labels: ['sev-1'], url: `${SITE}/browse/SHIP-50` },
    { key: 'SHIP-51', summary: 'SEV-2 incident', severity: 'SEV-2', status: 'In Progress', components: [], labels: ['sev-2', 'payments'], url: `${SITE}/browse/SHIP-51` },
  ]);
  // The blocker list itself is untouched by the incident addition.
  assert.equal(r.blockers.length, 2);
  assert.equal(r.openBlockerCount, 1);
});

test('blockersResponse degrades to an empty incident list for pre-round-12 results', () => {
  const r = blockersResponse(fakeR); // fakeR.readiness carries no incidents field
  assert.deepEqual(r.incidents, []);
  assert.equal(r.openIncidentCount, 0);
});

test('compactReadiness diagnostics report the runbook rollback state per page', () => {
  const r = compactReadiness({
    ...fakeR,
    input: {
      ...fakeR.input,
      pages: [
        { title: 'Decision: ship it', lastUpdated: '2026-11-20T00:00:00.000Z', pageFetch: 'ok' },
        { title: 'Runbook: checkout deploy', lastUpdated: '2026-11-20T00:00:00.000Z', pageFetch: 'ok', hasRollbackSection: false },
        { title: 'Runbook: billing deploy', lastUpdated: null, pageFetch: 'http-403', hasRollbackSection: null },
      ],
    },
  });
  assert.deepEqual(r.diagnostics.pages, [
    { title: 'Decision: ship it', lastUpdatedKnown: true, fetchStatus: 'ok', hasRollbackSection: null, spaceIdKnown: false, linkKind: 'unknown' },
    { title: 'Runbook: checkout deploy', lastUpdatedKnown: true, fetchStatus: 'ok', hasRollbackSection: false, spaceIdKnown: false, linkKind: 'unknown' },
    { title: 'Runbook: billing deploy', lastUpdatedKnown: false, fetchStatus: 'http-403', hasRollbackSection: null, spaceIdKnown: false, linkKind: 'unknown' },
  ]);
});

test('missingResponse drops the blocker finding and keeps real URLs', () => {
  const r = missingResponse(fakeR);
  assert.equal(r.issueKey, 'SHIP-1');
  assert.equal(r.missing.length, 2);
  assert.deepEqual(r.missing.map((m) => m.title), ['Due date passed (2026-11-20)', 'No test evidence linked']);
  assert.equal(r.missing[0].url, `${SITE}/browse/SHIP-1`);
  assert.equal(r.missing[1].url, `${SITE}/browse/SHIP-1`);
  assert.deepEqual(r.linkedGoals, ['Ship v2.4']);
  assert.equal(r.identity, 'user');
});

test('compactReadiness carries the identity field', () => {
  const r = compactReadiness(fakeR);
  assert.equal(r.identity, 'user');
  assert.equal(r.score, 49);
  assert.equal(r.gates[0].url, `${SITE}/browse/SHIP-5`);
  assert.deepEqual(r.topFindings, [
    'blocker: 1 open blocker',
    'blocker: Due date passed (2026-11-20)',
    'medium: No test evidence linked',
  ]);
});

test('compactReadiness carries the people list (fix round 14, P1-8)', () => {
  const withPeople = {
    ...fakeR,
    people: [
      { accountId: 'a1', displayName: 'Ana', openCount: 3, teamNames: ['Checkout'] },
      { accountId: 'a2', displayName: 'Budi', openCount: 0, teamNames: [] },
    ],
  };
  assert.deepEqual(compactReadiness(withPeople).people, withPeople.people);
  // A readiness without people (older callers) maps to an empty list.
  assert.deepEqual(compactReadiness(fakeR).people, []);
});

test('compactReadiness carries the per-source coverage map (fix ronde 12)', () => {
  const coverage = [
    { source: 'jira', label: 'Jira', status: 'read', detail: '3 child issue(s); 1 blocker(s); 0 open SEV-1/2 incident(s) checked' },
    { source: 'confluence', label: 'Confluence', status: 'read', detail: '1 page(s) linked' },
    { source: 'bitbucket', label: 'Bitbucket', status: 'empty', detail: 'no Bitbucket PR links on this issue' },
    { source: 'github', label: 'GitHub', status: 'read', detail: '1 of 1 linked PR(s) read live' },
    { source: 'teamwork-graph', label: 'Teamwork Graph', status: 'unknown', detail: 'not read in this call (no Teamwork Graph context)' },
  ];
  assert.deepEqual(compactReadiness({ ...fakeR, coverage }).coverage, coverage);
  // A readiness without a map (older callers) maps to an empty list.
  assert.deepEqual(compactReadiness(fakeR).coverage, []);
});

test('compactReadiness carries peopleStatus, defaulting to not-attempted (fix round 12)', () => {
  const withStatus = {
    ...fakeR,
    people: [
      { accountId: 'a1', displayName: 'Ana', openCount: 3, teamNames: ['Checkout'], openReleaseKeys: ['SHIP-5'], releaseWorkOk: true },
    ],
    peopleStatus: { attempted: true, ok: false, error: 'User is not permitted to query this organization' },
  };
  assert.deepEqual(compactReadiness(withStatus).peopleStatus, {
    attempted: true,
    ok: false,
    error: 'User is not permitted to query this organization',
    reason: null,
  });
  assert.deepEqual(compactReadiness(withStatus).people[0].openReleaseKeys, ['SHIP-5']);
  // A readiness without peopleStatus (older callers) maps to not-attempted,
  // never to a silent "read OK, nothing found".
  assert.deepEqual(compactReadiness(fakeR).peopleStatus, { attempted: false, ok: false, error: null, reason: null });
});

test('compactReadiness diagnostics expose the applied config + page freshness (fix round 19c)', () => {
  const withDiag = {
    ...fakeR,
    config: { projectKey: 'SBOX', weights: {}, bands: {}, runbookSlaHours: 1, customized: true, source: 'project-property' },
    input: {
      ...fakeR.input,
      pages: [
        { id: '2129924', title: 'Runbook: checkout rollback (ShipCheck proof)', url: `${SITE}/x`, lastUpdated: '2026-12-04T16:41:51.334Z', pageFetch: 'ok' },
        { id: '999', title: 'Decision log', url: `${SITE}/y`, lastUpdated: null, pageFetch: 'http-403' },
      ],
    },
  };
  assert.deepEqual(compactReadiness(withDiag).diagnostics, {
    configSource: 'project-property',
    configCustomized: true,
    runbookSlaHours: 1,
    pages: [
      // Fix round 12: hasRollbackSection rides along (null here — neither
      // fixture page carries a body-read result).
      { title: 'Runbook: checkout rollback (ShipCheck proof)', lastUpdatedKnown: true, fetchStatus: 'ok', hasRollbackSection: null, spaceIdKnown: false, linkKind: 'unknown' },
      { title: 'Decision log', lastUpdatedKnown: false, fetchStatus: 'http-403', hasRollbackSection: null, spaceIdKnown: false, linkKind: 'unknown' },
    ],
  });
  // Missing config/input degrade to unknown/null/[] — never throw.
  assert.deepEqual(compactReadiness(fakeR).diagnostics, {
    configSource: 'unknown',
    configCustomized: false,
    runbookSlaHours: null,
    pages: [],
  });
});

// --- get-release-readiness (fix round 12: MCP fixVersions parity) --------

const fakeProject = {
  projectKey: 'SHIP',
  cached: false,
  epics: [
    { key: 'SHIP-1', summary: 'Payment provider sandbox migration', score: 49, band: 'Not ready', openBlockers: 1, openChildren: 2, versions: [], identity: 'user' },
    { key: 'SHIP-12', summary: 'Checkout revamp', score: 86, band: 'Ready', openBlockers: 0, openChildren: 3, versions: ['2.4'], identity: 'user' },
    { key: 'SHIP-27', summary: 'Billing migration', score: 34, band: 'Not ready', openBlockers: 1, openChildren: 6, versions: ['2.4'], identity: 'user' },
  ],
  rollup: [
    { name: '2.4', epics: [], worstScore: 34, band: 'Not ready', openBlockers: 1, openChildren: 9 },
    { name: 'Unreleased', epics: [], worstScore: 49, band: 'Not ready', openBlockers: 1, openChildren: 2 },
  ],
};
// The rollup groups carry the same row objects in the real result; the
// mapper only reads their keys for the group shape.
fakeProject.rollup[0].epics = [fakeProject.epics[1], fakeProject.epics[2]];
fakeProject.rollup[1].epics = [fakeProject.epics[0]];

test('releaseReadinessResponse returns the whole roll-up, worst release first', () => {
  const r = releaseReadinessResponse(fakeProject, null);
  assert.equal(r.projectKey, 'SHIP');
  assert.equal(r.identity, 'user');
  assert.equal(r.cached, false);
  assert.deepEqual(r.versions.map((v) => v.name), ['2.4', 'Unreleased']);
  assert.equal(r.versions[0].worstScore, 34);
  assert.equal(r.versions[0].band, 'Not ready');
  assert.deepEqual(r.versions[0].epics, ['SHIP-12', 'SHIP-27']);
  assert.equal(r.versions[1].worstScore, 49);
  assert.equal(r.epics.length, 3);
  assert.deepEqual(r.epics[1].versions, ['2.4']);
  assert.match(r.notes[0], /worst epic/);
});

test('releaseReadinessResponse with a version filter returns that release alone', () => {
  const r = releaseReadinessResponse(fakeProject, '2.4');
  assert.equal(r.version, '2.4');
  assert.equal(r.worstScore, 34);
  assert.equal(r.band, 'Not ready');
  assert.deepEqual(r.epics.map((e) => e.key), ['SHIP-12', 'SHIP-27']);
  assert.equal(r.identity, 'user');
});

test('releaseReadinessResponse with an unknown version errors and lists the known names', () => {
  const r = releaseReadinessResponse(fakeProject, '9.9');
  assert.match(r.error, /"9\.9" not found/);
  assert.match(r.error, /2\.4/);
  assert.match(r.error, /Unreleased/);
});

test('releaseReadinessResponse aggregates identity and keeps failed rows honest', () => {
  const mixed = {
    ...fakeProject,
    epics: [
      { ...fakeProject.epics[0], identity: 'app' },
      fakeProject.epics[1],
      { key: 'SHIP-99', summary: 'Gone', score: null, band: 'Unknown', error: 'Could not read SHIP-99 (404).', versions: [], identity: null },
    ],
  };
  const r = releaseReadinessResponse(mixed, null);
  assert.equal(r.identity, 'mixed');
  assert.equal(r.epics[2].score, null);
  assert.match(r.epics[2].error, /404/);
  assert.equal(releaseReadinessResponse({ projectKey: 'SHIP', epics: [], rollup: [] }, null).identity, 'unknown');
});

test('compactReadiness carries structured findings (fix round 22, §8 #6)', () => {
  const r = compactReadiness(fakeR);
  assert.deepEqual(r.findings, [
    { id: 'open-blockers', severity: 'blocker', title: '1 open blocker', detail: 'SHIP-5: Payment provider sandbox down', url: `${SITE}/browse/SHIP-5`, action: 'Resolve or re-scope SHIP-5 before shipping.' },
    { id: 'due-overdue', severity: 'blocker', title: 'Due date passed (2026-11-20)', detail: 'Was due 14 day(s) ago and is still open.', url: `${SITE}/browse/SHIP-1`, action: 'Re-plan the date or cut scope to meet it.' },
    { id: 'no-test-evidence', severity: 'medium', title: 'No test evidence linked', detail: 'No child issue or page mentions testing/QA.', url: `${SITE}/browse/SHIP-1`, action: 'Add a test plan or link the test results.' },
  ]);
  // topFindings (the string form) stays untouched.
  assert.deepEqual(r.topFindings, ['blocker: 1 open blocker', 'blocker: Due date passed (2026-11-20)', 'medium: No test evidence linked']);
});

test('criticalBlockerKeys reads only the critical-blocker gate, deduped', () => {
  assert.deepEqual(criticalBlockerKeys(fakeR), ['SHIP-5']);
  const noGate = { readiness: { gates: [{ id: 'other-gate', blockers: [{ key: 'SHIP-9' }] }] } };
  assert.deepEqual(criticalBlockerKeys(noGate), []);
  const dupes = { readiness: { gates: [{ id: 'critical-blocker', blockers: [{ key: 'ship-5' }, { key: 'SHIP-5' }, { key: 'SHIP-6' }] }] } };
  assert.deepEqual(criticalBlockerKeys(dupes), ['SHIP-5', 'SHIP-6']);
  assert.deepEqual(criticalBlockerKeys({}), []);
});

test('compactReadiness carries the Reviewer flag + gate mode as MCP sees them (fix round 23)', () => {
  const withFlag = {
    ...fakeR,
    reviewer: { enabled: true, source: 'property' },
    gateMode: { mode: 'note', source: 'kvs' },
  };
  assert.deepEqual(compactReadiness(withFlag).reviewer, { enabled: true, source: 'property' });
  assert.deepEqual(compactReadiness(withFlag).gateMode, { mode: 'note', source: 'kvs' });
  // Absent on older readiness objects → honest defaults, never throw.
  assert.deepEqual(compactReadiness(fakeR).reviewer, { enabled: false, source: 'unknown' });
  assert.deepEqual(compactReadiness(fakeR).gateMode, { mode: 'warn', source: 'unknown' });
});

test('cutResponse shapes the cut result flat for MCP (fix round 29)', () => {
  const res = cutResponse({
    issueKey: 'SBOX-1',
    mode: 'cut',
    targetVersion: '1.0',
    versionCreated: true,
    children: [{ key: 'SBOX-11', summary: 'Child', previousVersions: [] }],
    moved: [{ key: 'SBOX-11', versions: ['1.0'] }],
    failed: [],
    beforeScore: 89,
    beforeBand: 'Ready',
    afterScore: 95,
    afterBand: 'Ready',
    scoreMatchesPlan: true,
    dryRun: false,
    executed: true,
    commentPosted: true,
    note: 'Cut executed live.',
  });
  assert.equal(res.issueKey, 'SBOX-1');
  assert.equal(res.afterScore, 95);
  assert.equal(res.scoreMatchesPlan, true);
  assert.equal(res.executed, true);
  assert.equal(res.versionCreated, true);
  assert.deepEqual(res.moved, [{ key: 'SBOX-11', versions: ['1.0'] }]);
  // A dry-run result keeps the same shape with executed:false.
  const dry = cutResponse({ issueKey: 'SBOX-1', mode: 'cut', targetVersion: '1.0', dryRun: true, beforeScore: 89, afterScore: 95, note: 'Dry run.' });
  assert.equal(dry.dryRun, true);
  assert.equal(dry.executed, false);
  assert.deepEqual(dry.moved, []);
});

test('subtaskResponse shapes the refinement result flat for MCP (fix ronde 12)', () => {
  const res = subtaskResponse({
    issueKey: 'SBOX-1',
    subtaskTypeId: '10003',
    subtaskTypeName: 'Sub-task',
    subtasks: [
      { itemKey: 'SBOX-11', kind: 'child', parentKey: 'SBOX-11', parentIsEpic: false, summary: 'Refine SBOX-11: Child SBOX-11', itemUrl: null },
      { itemKey: 'SBOX-40', kind: 'blocker', parentKey: 'SBOX-1', parentIsEpic: true, summary: 'Refine SBOX-40: Blocker SBOX-40', itemUrl: 'https://aldyfitry67.atlassian.net/browse/SBOX-40' },
    ],
    created: [
      { key: 'SBOX-12', itemKey: 'SBOX-11', kind: 'child', parentKey: 'SBOX-11', summary: 'Refine SBOX-11: Child SBOX-11' },
      { key: 'SBOX-13', itemKey: 'SBOX-40', kind: 'blocker', parentKey: 'SBOX-1', summary: 'Refine SBOX-40: Blocker SBOX-40' },
    ],
    failed: [],
    beforeScore: 74,
    beforeBand: 'Not ready',
    planAfterScore: 95,
    planAfterBand: 'Ready',
    // Epic-parented blocker sub-task dropped the live score 74 → 73;
    // the response must carry the LIVE number, not the plan's 95.
    afterScore: 73,
    afterBand: 'Not ready',
    warnsEpicParent: true,
    dryRun: false,
    executed: true,
    commentPosted: true,
    note: 'Created 2 refinement sub-task(s). Live score 74 → 73.',
  });
  assert.equal(res.issueKey, 'SBOX-1');
  assert.equal(res.subtaskTypeName, 'Sub-task');
  assert.equal(res.planAfterScore, 95);
  assert.equal(res.afterScore, 73);
  assert.equal(res.warnsEpicParent, true);
  assert.equal(res.executed, true);
  assert.deepEqual(res.created.map((c) => c.key), ['SBOX-12', 'SBOX-13']);
  assert.equal(res.subtasks[1].itemUrl, 'https://aldyfitry67.atlassian.net/browse/SBOX-40');
  // A dry-run result keeps the same shape with executed:false and the
  // plan score as afterScore (same convention as cutResponse).
  const dry = subtaskResponse({ issueKey: 'SBOX-1', subtaskTypeId: '10003', dryRun: true, beforeScore: 74, planAfterScore: 89, afterScore: 89, note: 'Dry run.' });
  assert.equal(dry.dryRun, true);
  assert.equal(dry.executed, false);
  assert.equal(dry.planAfterScore, 89);
  assert.deepEqual(dry.created, []);
});

// --- Ronde 19 (rank 4d): approval-request display names never fall back to a raw UUID ---

test('resolveRequestDisplayNames: names from the people/suggestions lists win, no API call', async () => {
  let calls = 0;
  const names = await resolveRequestDisplayNames({
    reviewerAccountId: 'acct:reviewer-1',
    callerId: 'acct:caller-1',
    displayNameOf: (id) => ({ 'acct:reviewer-1': 'Rani Reviewer', 'acct:caller-1': 'Aldi Caller' }[id] || null),
    fetchNameFn: async () => { calls += 1; return 'must not be called'; },
  });
  assert.equal(names.reviewerName, 'Rani Reviewer');
  assert.equal(names.requestedByName, 'Aldi Caller');
  assert.equal(calls, 0);
});

test('resolveRequestDisplayNames: an id missing from the lists is resolved via the user API', async () => {
  const names = await resolveRequestDisplayNames({
    reviewerAccountId: '712020:8a552c05-aaa',
    callerId: '712020:8a552c05-bbb',
    displayNameOf: () => null,
    fetchNameFn: async (id) => (id === '712020:8a552c05-aaa' ? 'Test User 1' : 'Hasan Asgap'),
  });
  assert.equal(names.reviewerName, 'Test User 1');
  assert.equal(names.requestedByName, 'Hasan Asgap');
});

test('resolveRequestDisplayNames: a failed lookup never returns a raw UUID — human labels instead', async () => {
  const names = await resolveRequestDisplayNames({
    reviewerAccountId: '712020:8a552c05-aaa',
    callerId: '712020:8a552c05-bbb',
    displayNameOf: () => null,
    fetchNameFn: async () => null,
  });
  assert.equal(names.reviewerName, null);
  assert.equal(names.requestedByName, 'the agent');
  assert.doesNotMatch(JSON.stringify(names), /712020/);
  const throwing = await resolveRequestDisplayNames({
    reviewerAccountId: '712020:8a552c05-aaa',
    callerId: '',
    displayNameOf: () => null,
    fetchNameFn: async () => { throw new Error('user API down'); },
  });
  assert.equal(throwing.reviewerName, null);
  assert.equal(throwing.requestedByName, 'the agent');
});

// --- No-arg --request pending-check ordering (fix ronde 20, cacat juri #7) ---

// The live SBOX-1 pending request (round 39 evidence): Test User 1,
// commentId 10075, requested 7 Dec 2026. A no-arg call on this
// single-user site used to refuse "No one to ask" (empty shortlist)
// while this record sat there; the pending check now runs first.
const sbox1Pending = {
  issueKey: 'SBOX-1',
  reviewerAccountId: '712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273',
  reviewerName: 'Test User 1',
  requestedByAccountId: '712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273',
  requestedByName: 'the agent',
  score: 74,
  band: 'At risk',
  criticalBlockers: [],
  requestedAt: 1796573242579,
  status: 'pending',
  commentId: '10075',
};

test('resolveNoArgReviewerOrPending: no-arg returns the pending request when one exists (empty shortlist)', async () => {
  const r = await resolveNoArgReviewerOrPending({
    reviewerAccountId: '',
    suggestions: [],
    excludeAccountIds: [],
    readPendingFn: async () => sbox1Pending,
  });
  assert.equal(r.pending, sbox1Pending);
  assert.equal(r.pending.commentId, '10075');
  assert.equal(r.pending.reviewerName, 'Test User 1');
  assert.equal(r.reviewerAccountId, null);
});

test('resolveNoArgReviewerOrPending: no-arg with no pending and an empty shortlist picks nobody (guard #3)', async () => {
  const r = await resolveNoArgReviewerOrPending({
    reviewerAccountId: '',
    suggestions: [],
    excludeAccountIds: [],
    readPendingFn: async () => null,
  });
  assert.equal(r.pending, null);
  assert.equal(r.reviewerAccountId, null);
});

test('resolveNoArgReviewerOrPending: an explicit reviewer never consults the pending read', async () => {
  let consulted = false;
  const r = await resolveNoArgReviewerOrPending({
    reviewerAccountId: '712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273',
    suggestions: [],
    excludeAccountIds: [],
    readPendingFn: async () => { consulted = true; return sbox1Pending; },
  });
  assert.equal(r.reviewerAccountId, '712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273');
  assert.equal(r.pending, null);
  assert.equal(consulted, false);
});

test('resolveNoArgReviewerOrPending: no-arg with no pending still picks the top of the shortlist', async () => {
  const r = await resolveNoArgReviewerOrPending({
    reviewerAccountId: '',
    suggestions: [{ accountId: 'acct:teammate', displayName: 'Teammate' }],
    excludeAccountIds: [],
    readPendingFn: async () => null,
  });
  assert.equal(r.reviewerAccountId, 'acct:teammate');
  assert.equal(r.reviewerName, 'Teammate');
  assert.equal(r.pending, null);
});

test('resolveNoArgReviewerOrPending: a pending request wins over the shortlist — no second reviewer is picked', async () => {
  const r = await resolveNoArgReviewerOrPending({
    reviewerAccountId: '',
    suggestions: [{ accountId: 'acct:teammate', displayName: 'Teammate' }],
    excludeAccountIds: [],
    readPendingFn: async () => sbox1Pending,
  });
  assert.equal(r.pending, sbox1Pending);
  assert.equal(r.reviewerAccountId, null);
});
