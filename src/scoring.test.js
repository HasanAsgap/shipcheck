// Unit tests for the ShipCheck scoring engine — run with `npm test` (node:test, no deps).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeReadiness, simulateWhatIf, WEIGHTS } from './scoring.js';

const NOW = '2026-11-26T00:00:00.000Z';
const baseIssue = {
  key: 'SHIP-1',
  summary: 'Test epic',
  status: 'In Progress',
  duedate: null,
  updated: '2026-11-25T00:00:00.000Z',
};
const child = (key, status = 'Done') => ({
  key,
  summary: 'Do a thing',
  status,
  issuetype: 'Story',
  assignee: null,
  labels: [],
  updated: '2026-11-25T00:00:00.000Z',
});
const page = (title = 'Decision: ship it', lastUpdated = '2026-11-20T00:00:00.000Z') => ({
  id: '1',
  title,
  url: 'https://example.atlassian.net/wiki/pages/1',
  lastUpdated,
});
const testChild = () => ({
  key: 'SHIP-2',
  summary: 'Add regression tests',
  status: 'Done',
  issuetype: 'Task',
  assignee: null,
  labels: ['qa'],
  updated: '2026-11-25T00:00:00.000Z',
});

test('all-clear epic scores 100 and is Ready', () => {
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [],
    pullRequests: [{ id: '1', title: 'PR', state: 'MERGED', approved: true, checksFailed: false }],
    pages: [page()],
    assigneeLoad: [{ accountId: 'a', displayName: 'Ana', openCount: 3 }],
    comments: [{ createdAt: '2026-11-25T00:00:00.000Z' }],
  });
  assert.equal(r.score, 100);
  assert.equal(r.band, 'Ready');
  assert.equal(r.findings.length, 0);
});

// --- Open SEV-1/2 incidents + runbook freshness (fix round 14, P1-6) ----

const incident = (key, severity, status = 'In Progress', components = [], labels = []) => ({
  key,
  severity,
  summary: `${severity} incident`,
  status,
  components,
  labels,
  url: null,
});
const childWith = (key, { components = [], labels = [] } = {}) => ({
  key,
  summary: 'Do a thing',
  status: 'Done',
  issuetype: 'Story',
  assignee: null,
  labels,
  components,
  updated: '2026-11-25T00:00:00.000Z',
});
const clearInput = (overrides = {}) => ({
  now: NOW,
  issue: baseIssue,
  children: [child('SHIP-2'), testChild()],
  blockers: [],
  pullRequests: [{ id: '1', title: 'PR', state: 'MERGED', approved: true, checksFailed: false }],
  pages: [page()],
  assigneeLoad: [],
  comments: [{ createdAt: '2026-11-25T00:00:00.000Z' }],
  ...overrides,
});

test('a SEV-1 incident sharing a component with a child deducts 10 as a blocker', () => {
  const r = computeReadiness(clearInput({
    children: [childWith('SHIP-2', { components: ['checkout'] }), testChild()],
    incidents: [incident('SHIP-50', 'SEV-1', 'In Progress', ['checkout'], ['sev-1'])],
  }));
  assert.equal(r.score, 90);
  assert.equal(r.findings.length, 1);
  assert.equal(r.findings[0].id, 'open-incidents');
  assert.equal(r.findings[0].severity, 'blocker');
  assert.match(r.findings[0].title, /1 open SEV-1\/2 incident/);
});

test('a SEV-2 incident sharing a label deducts 10 as high severity', () => {
  const r = computeReadiness(clearInput({
    children: [childWith('SHIP-2', { labels: ['payments'] }), testChild()],
    incidents: [incident('SHIP-51', 'SEV-2', 'In Progress', [], ['sev-2', 'payments'])],
  }));
  assert.equal(r.score, 90);
  assert.equal(r.findings[0].severity, 'high');
});

test('an incident on a different component and label does not collide', () => {
  const r = computeReadiness(clearInput({
    children: [childWith('SHIP-2', { components: ['checkout'], labels: ['payments'] }), testChild()],
    incidents: [incident('SHIP-52', 'SEV-1', 'In Progress', ['billing'], ['sev-1', 'billing'])],
  }));
  assert.equal(r.score, 100);
  assert.equal(r.findings.length, 0);
});

test('with nothing to compare against, any open SEV-1/2 in the project counts', () => {
  const r = computeReadiness(clearInput({
    // The test child carries its evidence in the SUMMARY ('Add regression
    // tests') but no labels/components — so there is nothing to compare
    // against and the project-wide fallback applies.
    children: [child('SHIP-2'), { ...testChild(), labels: [] }],
    incidents: [incident('SHIP-53', 'SEV-2', 'In Progress', [], ['sev-2'])],
  }));
  assert.equal(r.score, 90);
  assert.equal(r.findings[0].id, 'open-incidents');
});

test('a Done incident never counts, even when it collides', () => {
  const r = computeReadiness(clearInput({
    children: [childWith('SHIP-2', { components: ['checkout'] }), testChild()],
    incidents: [incident('SHIP-54', 'SEV-1', 'Done', ['checkout'], ['sev-1'])],
  }));
  assert.equal(r.score, 100);
  assert.equal(r.findings.length, 0);
});

test('incident deductions cap at 20 for three colliding incidents', () => {
  const r = computeReadiness(clearInput({
    // All three incidents share the 'payments' label with a child, so all
    // three collide (3 x 10 = 30, capped at 20). testChild() stays so the
    // no-test-evidence check does not deduct as well. Fix round 12: the
    // three also share ONE label, so the cluster rule adds its -5 once —
    // the per-incident cap (20) does not swallow the cluster signal.
    children: [childWith('SHIP-2', { labels: ['payments'] }), testChild()],
    incidents: [
      incident('SHIP-55', 'SEV-1', 'In Progress', [], ['sev-1', 'payments']),
      incident('SHIP-56', 'SEV-2', 'In Progress', [], ['sev-2', 'payments']),
      incident('SHIP-57', 'SEV-2', 'In Progress', [], ['sev-2', 'payments']),
    ],
  }));
  assert.equal(r.score, 75); // 100 - 20 (capped) - 5 (cluster)
  assert.equal(r.findings[0].severity, 'blocker');
  assert.match(r.findings[0].title, /3 open SEV-1\/2 incidents/);
  assert.ok(r.findings.some((f) => f.id === 'incident-cluster'));
});

// --- SEV-1 hard gate (fix ronde 19, rank 4b — judge ronde 18 defect #7) ---

const sevInput = (incidents) => clearInput({
  children: [childWith('SHIP-2', { components: ['checkout'] }), testChild()],
  incidents,
});

test('sevHardGate off (default): a colliding SEV-1 only deducts — score 90, still Ready, no gate', () => {
  const r = computeReadiness(sevInput([incident('SHIP-54', 'SEV-1', 'In Progress', ['checkout'], ['sev-1'])]));
  assert.equal(r.score, 90);
  assert.equal(r.band, 'Ready');
  assert.equal(r.gates.length, 0);
});

test('sevHardGate sev1: a colliding SEV-1 forces the gate + Not ready, score unchanged at 90', () => {
  const r = computeReadiness(
    sevInput([incident('SHIP-54', 'SEV-1', 'In Progress', ['checkout'], ['sev-1'])]),
    WEIGHTS,
    undefined,
    { sevHardGate: 'sev1' },
  );
  assert.equal(r.score, 90);
  assert.equal(r.band, 'Not ready');
  assert.equal(r.gates.length, 1);
  assert.equal(r.gates[0].id, 'sev-incident-block');
  assert.match(r.gates[0].title, /SEV-1/);
  assert.match(r.gates[0].detail, /SHIP-54/);
});

test('sevHardGate sev1: a colliding SEV-2 alone does NOT gate', () => {
  const r = computeReadiness(
    sevInput([incident('SHIP-55', 'SEV-2', 'In Progress', ['checkout'], ['sev-2'])]),
    WEIGHTS,
    undefined,
    { sevHardGate: 'sev1' },
  );
  assert.equal(r.score, 90);
  assert.equal(r.band, 'Ready');
  assert.equal(r.gates.length, 0);
});

test('sevHardGate sev1-sev2: a colliding SEV-2 gates too', () => {
  const r = computeReadiness(
    sevInput([incident('SHIP-55', 'SEV-2', 'In Progress', ['checkout'], ['sev-2'])]),
    WEIGHTS,
    undefined,
    { sevHardGate: 'sev1-sev2' },
  );
  assert.equal(r.score, 90);
  assert.equal(r.band, 'Not ready');
  assert.ok(r.gates.some((g) => g.id === 'sev-incident-block'));
});

test('sevHardGate sev1: a Done SEV-1 never gates', () => {
  const r = computeReadiness(
    sevInput([incident('SHIP-54', 'SEV-1', 'Done', ['checkout'], ['sev-1'])]),
    WEIGHTS,
    undefined,
    { sevHardGate: 'sev1' },
  );
  assert.equal(r.score, 100);
  assert.equal(r.band, 'Ready');
  assert.equal(r.gates.length, 0);
});

test('sevHardGate unknown value is treated as off, never as a gate', () => {
  const r = computeReadiness(
    sevInput([incident('SHIP-54', 'SEV-1', 'In Progress', ['checkout'], ['sev-1'])]),
    WEIGHTS,
    undefined,
    { sevHardGate: 'everything' },
  );
  assert.equal(r.score, 90);
  assert.equal(r.band, 'Ready');
  assert.equal(r.gates.length, 0);
});

test('simulateWhatIf carries the SEV gate through before/after (no assumption resolves incidents)', () => {
  const input = sevInput([incident('SHIP-54', 'SEV-1', 'In Progress', ['checkout'], ['sev-1'])]);
  const sim = simulateWhatIf(input, { addTestEvidence: true }, WEIGHTS, undefined, { sevHardGate: 'sev1' });
  assert.equal(sim.before.score, 90);
  assert.equal(sim.before.band, 'Not ready');
  assert.ok(sim.before.gates.some((g) => g.id === 'sev-incident-block'));
  assert.equal(sim.after.score, 90);
  assert.equal(sim.after.band, 'Not ready');
  assert.ok(sim.after.gates.some((g) => g.id === 'sev-incident-block'));
});

test('a runbook page not updated in 90 days deducts 8', () => {
  const r = computeReadiness(clearInput({
    pages: [page(), page('Runbook: checkout deploy', '2026-08-01T00:00:00.000Z')],
  }));
  assert.equal(r.score, 92);
  assert.equal(r.findings.length, 1);
  assert.equal(r.findings[0].id, 'stale-runbook');
  assert.equal(r.findings[0].severity, 'medium');
  assert.match(r.findings[0].title, /117 days ago/);
});

test('a fresh runbook page deducts nothing', () => {
  const r = computeReadiness(clearInput({
    pages: [page(), page('Runbook: checkout deploy', '2026-11-20T00:00:00.000Z')],
  }));
  assert.equal(r.score, 100);
  assert.equal(r.findings.length, 0);
});

test('no runbook page linked is a note, not a deduction', () => {
  const r = computeReadiness(clearInput());
  assert.equal(r.score, 100);
  assert.equal(r.findings.length, 0);
  assert.ok(r.notes.some((n) => /runbook freshness unknown/i.test(n)));
});

test('a linked runbook whose last-updated cannot be read is a VISIBLE note, not a silent skip (fix round 19d)', () => {
  const r = computeReadiness(clearInput({
    pages: [page(), page('Runbook: checkout deploy', null)],
  }));
  assert.equal(r.score, 100);
  assert.equal(r.findings.length, 0);
  assert.ok(r.notes.some((n) => /last-updated could not be read/i.test(n)));
});

// --- Configurable runbook-freshness SLA in hours (fix round 19) ----

test('a 1-hour SLA deducts 8 for a runbook 2 hours old', () => {
  const r = computeReadiness(clearInput({
    pages: [page(), page('Runbook: checkout deploy', '2026-11-25T22:00:00.000Z')],
  }), { ...WEIGHTS, staleRunbookHours: 1 });
  assert.equal(r.score, 92);
  assert.equal(r.findings.length, 1);
  assert.equal(r.findings[0].id, 'stale-runbook');
  assert.match(r.findings[0].title, /2 hours ago/);
  assert.match(r.findings[0].title, /SLA 1 hours/);
});

test('a 1-hour SLA deducts nothing for a runbook 30 minutes old', () => {
  const r = computeReadiness(clearInput({
    pages: [page(), page('Runbook: checkout deploy', '2026-11-25T23:30:00.000Z')],
  }), { ...WEIGHTS, staleRunbookHours: 1 });
  assert.equal(r.score, 100);
  assert.equal(r.findings.length, 0);
});

test('a 1-day SLA deducts 8 for a runbook 2 days old, title in days', () => {
  const r = computeReadiness(clearInput({
    pages: [page(), page('Runbook: checkout deploy', '2026-11-24T00:00:00.000Z')],
  }), { ...WEIGHTS, staleRunbookHours: 24 });
  assert.equal(r.score, 92);
  assert.equal(r.findings.length, 1);
  assert.match(r.findings[0].title, /2 days ago/);
  assert.match(r.findings[0].title, /SLA 1 day\)/);
});

test('a stored config without staleRunbookHours falls back to staleRunbookDays', () => {
  const legacy = { ...WEIGHTS };
  delete legacy.staleRunbookHours;
  legacy.staleRunbookDays = 1;
  const stale = computeReadiness(clearInput({
    pages: [page(), page('Runbook: checkout deploy', '2026-11-24T00:00:00.000Z')],
  }), legacy);
  assert.equal(stale.score, 92);
  const fresh = computeReadiness(clearInput({
    pages: [page(), page('Runbook: checkout deploy', '2026-11-25T12:00:00.000Z')],
  }), legacy);
  assert.equal(fresh.score, 100);
});

test('an invalid SLA (0 / negative) falls back to the day cap, never to never-stale', () => {
  for (const bad of [0, -5, Number.NaN]) {
    const r = computeReadiness(clearInput({
      pages: [page(), page('Runbook: checkout deploy', '2026-11-24T00:00:00.000Z')],
    }), { ...WEIGHTS, staleRunbookHours: bad, staleRunbookDays: 1 });
    assert.equal(r.score, 92, `staleRunbookHours=${bad} must fall back to the 1-day cap`);
  }
});

// --- Incident cluster (2+ on one surface) + runbook rollback section (fix round 12) ----

const runbookPage = (lastUpdated, hasRollbackSection) => ({
  id: '2',
  title: 'Runbook: checkout deploy',
  url: 'https://example.atlassian.net/wiki/pages/2',
  lastUpdated,
  ...(hasRollbackSection === undefined ? {} : { hasRollbackSection }),
});

test('two SEV-2 incidents sharing one label deduct 10 each PLUS a 5 cluster deduction', () => {
  const r = computeReadiness(clearInput({
    children: [childWith('SHIP-2', { labels: ['payments'] }), testChild()],
    incidents: [
      incident('SHIP-60', 'SEV-2', 'In Progress', [], ['sev-2', 'payments']),
      incident('SHIP-61', 'SEV-2', 'In Progress', [], ['sev-2', 'payments']),
    ],
  }));
  assert.equal(r.score, 75); // 100 - 20 (2 x 10) - 5 (cluster)
  assert.deepEqual(r.findings.map((f) => f.id).sort(), ['incident-cluster', 'open-incidents']);
  const cluster = r.findings.find((f) => f.id === 'incident-cluster');
  assert.equal(cluster.severity, 'high');
  assert.match(cluster.title, /2 open SEV-1\/2 incidents on the same label 'payments'/);
  assert.equal(r.counts.collidingIncidents, 2);
  assert.equal(r.counts.openIncidents, 2);
  assert.equal(r.incidents.length, 2);
});

test('two colliding incidents on DIFFERENT surfaces deduct per incident but no cluster', () => {
  const r = computeReadiness(clearInput({
    children: [childWith('SHIP-2', { components: ['checkout'], labels: ['payments'] }), testChild()],
    incidents: [
      incident('SHIP-62', 'SEV-2', 'In Progress', ['checkout'], ['sev-2']),
      incident('SHIP-63', 'SEV-2', 'In Progress', [], ['sev-2', 'payments']),
    ],
  }));
  assert.equal(r.score, 80); // 100 - 20, no cluster
  assert.deepEqual(r.findings.map((f) => f.id), ['open-incidents']);
});

test('a single colliding incident never fires the cluster rule', () => {
  const r = computeReadiness(clearInput({
    children: [childWith('SHIP-2', { components: ['checkout'] }), testChild()],
    incidents: [incident('SHIP-64', 'SEV-1', 'In Progress', ['checkout'], ['sev-1'])],
  }));
  assert.equal(r.score, 90);
  assert.deepEqual(r.findings.map((f) => f.id), ['open-incidents']);
});

test('a cluster with a SEV-1 in it is blocker severity, and names the shared component', () => {
  const r = computeReadiness(clearInput({
    children: [childWith('SHIP-2', { components: ['checkout'] }), testChild()],
    incidents: [
      incident('SHIP-65', 'SEV-1', 'In Progress', ['checkout'], ['sev-1']),
      incident('SHIP-66', 'SEV-2', 'In Progress', ['checkout'], ['sev-2']),
    ],
  }));
  assert.equal(r.score, 75);
  const cluster = r.findings.find((f) => f.id === 'incident-cluster');
  assert.equal(cluster.severity, 'blocker');
  assert.match(cluster.title, /same component 'checkout'/);
});

test('with nothing to compare against, two open incidents count but no cluster can be named', () => {
  const r = computeReadiness(clearInput({
    children: [child('SHIP-2'), { ...testChild(), labels: [] }],
    incidents: [
      incident('SHIP-67', 'SEV-2', 'In Progress', [], ['sev-2']),
      incident('SHIP-68', 'SEV-2', 'In Progress', [], ['sev-2']),
    ],
  }));
  assert.equal(r.score, 80); // 100 - 20, fallback counts both, cluster needs a surface
  assert.deepEqual(r.findings.map((f) => f.id), ['open-incidents']);
});

test('a fresh runbook page whose body was read and has no rollback section deducts 4', () => {
  const r = computeReadiness(clearInput({
    pages: [page(), runbookPage('2026-11-20T00:00:00.000Z', false)],
  }));
  assert.equal(r.score, 96);
  assert.equal(r.findings.length, 1);
  assert.equal(r.findings[0].id, 'no-rollback-section');
  assert.equal(r.findings[0].severity, 'medium');
  assert.match(r.findings[0].title, /no rollback section/);
});

test('a runbook page WITH a rollback section deducts nothing', () => {
  const r = computeReadiness(clearInput({
    pages: [page(), runbookPage('2026-11-20T00:00:00.000Z', true)],
  }));
  assert.equal(r.score, 100);
  assert.equal(r.findings.length, 0);
});

test('a runbook page whose body could not be read is a VISIBLE note, not a deduction', () => {
  const r = computeReadiness(clearInput({
    pages: [page(), runbookPage('2026-11-20T00:00:00.000Z', null)],
  }));
  assert.equal(r.score, 100);
  assert.equal(r.findings.length, 0);
  assert.ok(r.notes.some((n) => /rollback section unknown/i.test(n)));
});

test('a stale runbook WITHOUT a rollback section deducts 8 AND 4', () => {
  const r = computeReadiness(clearInput({
    pages: [page(), runbookPage('2026-08-01T00:00:00.000Z', false)],
  }));
  assert.equal(r.score, 88); // 100 - 8 (stale) - 4 (no rollback)
  assert.deepEqual(r.findings.map((f) => f.id).sort(), ['no-rollback-section', 'stale-runbook']);
});

test('open blockers drag the score down, capped at 45', () => {
  const blockers = [1, 2, 3, 4].map((i) => ({
    key: `SHIP-9${i}`,
    summary: `Blocker ${i}`,
    status: 'In Progress',
    priority: 'High',
    url: null,
  }));
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers,
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  // 4 blockers x 15 = 60, capped at 45 -> 100 - 45 = 55
  assert.equal(r.score, 55);
  assert.equal(r.band, 'At risk');
  assert.equal(r.findings[0].severity, 'blocker');
  assert.equal(r.counts.openBlockers, 4);
});

test('one blocker costs exactly 15 points — and a Highest blocker is a hard gate', () => {
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [{ key: 'SHIP-99', summary: 'DB migration', status: 'To Do', priority: 'Highest', url: null }],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  assert.equal(r.score, 85);
  // The score is untouched by the gate — the BAND is what the gate forces.
  assert.equal(r.band, 'Not ready');
  assert.equal(r.gates.length, 1);
  assert.equal(r.gates[0].id, 'critical-blocker');
  assert.match(r.gates[0].detail, /SHIP-99/);
});

test('gate + finding carry the blocker deep link when the URL is known', () => {
  const url = 'https://aldyfitry67.atlassian.net/browse/SHIP-99';
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [{ key: 'SHIP-99', summary: 'DB migration', status: 'To Do', priority: 'Highest', url }],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  // Gate: the blocker key renders as a real anchor in the panel.
  assert.equal(r.gates.length, 1);
  assert.equal(r.gates[0].url, url);
  assert.deepEqual(r.gates[0].blockers, [{ key: 'SHIP-99', summary: 'DB migration', url }]);
  // Finding: same link list, plus the existing first-blocker url.
  const f = r.findings.find((x) => x.id === 'open-blockers');
  assert.ok(f, 'open-blockers finding exists');
  assert.equal(f.url, url);
  assert.deepEqual(f.blockers, [{ key: 'SHIP-99', summary: 'DB migration', url }]);
});

test('gate + finding degrade to plain text when no URL is known (Rovo/MCP path)', () => {
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [{ key: 'SHIP-99', summary: 'DB migration', status: 'To Do', priority: 'Highest', url: null }],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  assert.equal(r.gates[0].url, null);
  assert.deepEqual(r.gates[0].blockers, [{ key: 'SHIP-99', summary: 'DB migration', url: null }]);
  const f = r.findings.find((x) => x.id === 'open-blockers');
  assert.equal(f.url, null);
  assert.deepEqual(f.blockers, [{ key: 'SHIP-99', summary: 'DB migration', url: null }]);
  // Detail text is unchanged, so the panel fallback renders exactly as before.
  assert.match(r.gates[0].detail, /SHIP-99: DB migration/);
  assert.match(f.detail, /SHIP-99: DB migration/);
});

test('a non-critical blocker caps the band at At risk (score still 85)', () => {
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [{ key: 'SHIP-99', summary: 'DB migration', status: 'To Do', priority: 'High', url: null }],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  assert.equal(r.score, 85);
  assert.equal(r.band, 'At risk');
  assert.equal(r.gates.length, 1);
  assert.equal(r.gates[0].id, 'open-blocker');
});

test('no blockers means no gates', () => {
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [],
    pullRequests: [{ id: '1', title: 'PR', state: 'MERGED', approved: true, checksFailed: false }],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  assert.equal(r.score, 100);
  assert.equal(r.band, 'Ready');
  assert.deepEqual(r.gates, []);
});

test('what-if: fixing the blocker + PR + page + tests lifts a messy epic to Ready', () => {
  const messy = {
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2', 'In Progress')],
    blockers: [{ key: 'SHIP-99', summary: 'DB migration', status: 'To Do', priority: 'Highest', url: null }],
    pullRequests: [{ id: '1', title: 'PR one', state: 'OPEN', approved: false, checksFailed: false }],
    pages: [],
    assigneeLoad: [],
    comments: [],
  };
  const sim = simulateWhatIf(messy, {
    resolveBlockers: ['SHIP-99'],
    approvePRs: ['1'],
    linkDecisionPage: true,
    addTestEvidence: true,
  });
  // Before: 1/1 child open -20, blocker -15, PR -8, no page -10, no test -8 = 39.
  assert.equal(sim.before.score, 39);
  assert.equal(sim.before.band, 'Not ready');
  assert.equal(sim.before.gates[0].id, 'critical-blocker');
  // After: only 1 of 2 children open (the assumed test child is Done) -10 = 90.
  assert.equal(sim.after.score, 90);
  assert.equal(sim.after.band, 'Ready');
  assert.deepEqual(sim.after.gates, []);
  assert.equal(sim.delta, 51);
  assert.deepEqual(sim.applied, [
    'Resolve blocker SHIP-99',
    'Approve PR 1',
    'Link a fresh decision page',
    'Add test evidence',
  ]);
});

test('what-if: closing a child while a critical blocker stays open is still Not ready', () => {
  const messy = {
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2', 'In Progress')],
    blockers: [{ key: 'SHIP-99', summary: 'DB migration', status: 'To Do', priority: 'Highest', url: null }],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  };
  const sim = simulateWhatIf(messy, { resolveChildren: ['SHIP-2'] });
  // Before: 1/1 child open -20, blocker -15, no test evidence -8 = 57.
  // After: only blocker -15 and no test evidence -8 = 77.
  assert.equal(sim.before.score, 57);
  assert.equal(sim.after.score, 77);
  assert.equal(sim.after.band, 'Not ready'); // gate still tripped
  assert.equal(sim.delta, 20);
  assert.deepEqual(sim.applied, ['Close child SHIP-2']);
});

test('what-if: unknown keys and empty assumptions change nothing', () => {
  const input = {
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [{ key: 'SHIP-99', summary: 'DB migration', status: 'To Do', priority: 'High', url: null }],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  };
  const sim = simulateWhatIf(input, { resolveBlockers: ['SHIP-999'], approvePRs: ['nope'] });
  assert.deepEqual(sim.applied, []);
  assert.equal(sim.delta, 0);
  assert.equal(sim.before.score, sim.after.score);
  const empty = simulateWhatIf(input, {});
  assert.deepEqual(empty.applied, []);
  assert.equal(empty.delta, 0);
  // The caller's input is never mutated.
  assert.equal(input.blockers.length, 1);
  assert.equal(input.children.length, 2);
});

test('score falls as more child work stays open', () => {
  const allOpen = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2', 'In Progress'), child('SHIP-3', 'To Do'), testChild()],
    blockers: [],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  // 2 of 3 open -> 20 * 2/3 = 13 (rounded)
  assert.equal(allOpen.score, 87);
  const allDone = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), child('SHIP-3'), testChild()],
    blockers: [],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  assert.equal(allDone.score, 100);
  assert.ok(allOpen.score < allDone.score);
});

test('merged PRs help nothing extra, unapproved PRs cost 8 each (capped)', () => {
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [],
    pullRequests: [
      { id: '1', title: 'PR one', state: 'OPEN', approved: false, checksFailed: false },
      { id: '2', title: 'PR two', state: 'OPEN', approved: false, checksFailed: true },
      { id: '3', title: 'PR three', state: 'MERGED', approved: true, checksFailed: false },
    ],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  // unapproved 2 x 8 = 16, failed checks 1 x 10 = 10, total 26 (under 30 cap) -> 74
  assert.equal(r.score, 74);
  assert.equal(r.band, 'At risk');
});

test('overdue due date costs 15 and is a blocker finding', () => {
  const r = computeReadiness({
    now: NOW,
    issue: { ...baseIssue, duedate: '2026-11-20' },
    children: [child('SHIP-2'), testChild()],
    blockers: [],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  assert.equal(r.score, 85);
  assert.ok(r.findings.some((f) => f.id === 'due-overdue' && f.severity === 'blocker'));
});

test('missing decision page and missing test evidence each cost points', () => {
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2', 'In Progress')],
    blockers: [],
    pullRequests: [],
    pages: [],
    assigneeLoad: [],
    comments: [],
  });
  // open child 1/1 -> -20, no page -10, no test evidence -8 -> 62
  assert.equal(r.score, 62);
  assert.ok(r.findings.some((f) => f.id === 'no-decision-page'));
  assert.ok(r.findings.some((f) => f.id === 'no-test-evidence'));
});

test('stale decision page costs 8; fresh page costs nothing', () => {
  const stale = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [],
    pullRequests: [],
    pages: [page('Decision: ship it', '2026-01-01T00:00:00.000Z')],
    assigneeLoad: [],
    comments: [],
  });
  assert.equal(stale.score, 92);
  assert.ok(stale.findings.some((f) => f.id === 'stale-decision-page'));
});

test('overloaded assignee costs 5', () => {
  const r = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [{ accountId: 'a', displayName: 'Ana', openCount: 12 }],
    comments: [],
  });
  assert.equal(r.score, 95);
  assert.ok(r.findings.some((f) => f.id === 'assignee-overload'));
});

test('worst case floors at 0 and is Not ready', () => {
  const r = computeReadiness({
    now: NOW,
    issue: { ...baseIssue, duedate: '2026-11-01', updated: '2026-10-01T00:00:00.000Z' },
    children: Array.from({ length: 6 }, (_, i) => child(`SHIP-1${i}`, 'To Do')),
    blockers: [1, 2, 3].map((i) => ({ key: `SHIP-8${i}`, summary: 'blocked', status: 'To Do', priority: 'High', url: null })),
    pullRequests: [1, 2, 3].map((i) => ({ id: `${i}`, title: `PR ${i}`, state: 'OPEN', approved: false, checksFailed: true })),
    pages: [],
    assigneeLoad: [{ accountId: 'a', displayName: 'Ana', openCount: 20 }],
    comments: [],
  });
  assert.equal(r.score, 0);
  assert.equal(r.band, 'Not ready');
});

test('bands: 80 Ready, 50-79 At risk, below 50 Not ready', () => {
  const mk = (scoreTarget) => {
    // Use a single blocker (15) plus N unapproved PRs (8 each) to walk the bands.
    const prs = Array.from({ length: scoreTarget }, (_, i) => ({
      id: `${i}`, title: `PR ${i}`, state: 'OPEN', approved: false, checksFailed: false,
    }));
    return computeReadiness({
      now: NOW,
      issue: baseIssue,
      children: [child('SHIP-2'), testChild()],
      blockers: [],
      pullRequests: prs,
      pages: [page()],
      assigneeLoad: [],
      comments: [],
    });
  };
  assert.equal(mk(0).band, 'Ready'); // 100
  assert.equal(mk(2).band, 'Ready'); // 84
  assert.equal(mk(3).band, 'At risk'); // 76
  assert.equal(mk(4).band, 'At risk'); // 4 PRs x 8 = 32, capped at 24 -> 76
  assert.equal(mk(4).score, 76);
  // Not ready needs a heavier hit: 3 blockers (45) + 2 unapproved PRs (16) = 39.
  const notReady = computeReadiness({
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [1, 2, 3].map((i) => ({ key: `SHIP-9${i}`, summary: 'blocked', status: 'To Do', priority: 'High', url: null })),
    pullRequests: [1, 2].map((i) => ({ id: `${i}`, title: `PR ${i}`, state: 'OPEN', approved: false, checksFailed: false })),
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  });
  assert.equal(notReady.score, 39);
  assert.equal(notReady.band, 'Not ready');
});

test('weights table is internally consistent', () => {
  assert.equal(WEIGHTS.blockerEach, 15);
  assert.equal(WEIGHTS.blockerCap, 45);
  assert.ok(WEIGHTS.prTotalCap >= WEIGHTS.prUnapprovedEach);
});

test('flags unknown PR reads instead of reporting zero PRs', () => {
  const base = {
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  };
  // Read failed (dev-status 401): 0 open PRs means "unknown", not "none".
  const unknown = computeReadiness({ ...base, prsUnknown: true });
  assert.equal(unknown.counts.openPullRequests, 0);
  assert.equal(unknown.counts.prsUnknown, true);
  // Read succeeded with no PRs: genuinely none.
  const none = computeReadiness({ ...base, prsUnknown: false });
  assert.equal(none.counts.openPullRequests, 0);
  assert.equal(none.counts.prsUnknown, false);
  // Flag absent (old callers / demo fixtures): defaults to false.
  const legacy = computeReadiness(base);
  assert.equal(legacy.counts.prsUnknown, false);
});

test('remote-link PRs are counted but never deducted (state UNKNOWN)', () => {
  const base = {
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  };
  const remote = {
    id: 'remote-link:https://github.com/HasanAsgap/shipcheck/pull/1',
    title: 'Fix round 3 (docs)',
    state: 'UNKNOWN',
    approved: false,
    checksFailed: false,
    url: 'https://github.com/HasanAsgap/shipcheck/pull/1',
    source: 'remote-link',
  };
  // A linked PR with unknown review state costs NOTHING — the score stays 100.
  const r = computeReadiness({ ...base, pullRequests: [remote], prsUnknown: true });
  assert.equal(r.score, 100);
  assert.equal(r.counts.openPullRequests, 1);
  assert.equal(r.counts.prsFromRemoteLinks, 1);
  assert.equal(r.counts.prsUnknown, true);
  const f = r.findings.find((x) => x.id === 'pr-remote-link');
  assert.ok(f);
  assert.equal(f.severity, 'low');
  assert.match(f.title, /review status unknown/);
  // The same PR via dev-status (state OPEN, unapproved) DOES deduct 8.
  const judged = computeReadiness({
    ...base,
    pullRequests: [{ ...remote, state: 'OPEN', source: undefined }],
    prsUnknown: false,
  });
  assert.equal(judged.score, 92);
  assert.equal(judged.counts.prsFromRemoteLinks, 0);
  assert.equal(judged.findings.some((x) => x.id === 'pr-remote-link'), false);
});

test('custom weights and bands change the score and the band', () => {
  const base = {
    now: NOW,
    issue: baseIssue,
    children: [child('SHIP-2'), testChild()],
    blockers: [{ key: 'SHIP-90', summary: 'blocked', status: 'To Do', priority: 'High', url: null }],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  };
  // Default: 1 blocker = -15 -> 85. The open-blocker gate caps the band at
  // 'At risk' even though 85 >= 80 (gates, not vibes).
  const dflt = computeReadiness(base);
  assert.equal(dflt.score, 85);
  assert.equal(dflt.band, 'At risk');
  // Lighter blocker weight: -5 -> 95. The gate still caps the band.
  const light = computeReadiness(base, { ...WEIGHTS, blockerEach: 5 });
  assert.equal(light.score, 95);
  assert.equal(light.band, 'At risk');
  // Bands matter when no gate is open: 2 unapproved PRs -> 84.
  const prBase = { ...base, blockers: [], pullRequests: [1, 2].map((i) => ({ id: `${i}`, title: `PR ${i}`, state: 'OPEN', approved: false, checksFailed: false })) };
  const prDefault = computeReadiness(prBase);
  assert.equal(prDefault.score, 84);
  assert.equal(prDefault.band, 'Ready');
  const strict = computeReadiness(prBase, WEIGHTS, { readyAt: 90, atRiskAt: 60 });
  assert.equal(strict.score, 84);
  assert.equal(strict.band, 'At risk');
  // simulateWhatIf threads the same weights/bands through.
  const sim = simulateWhatIf(
    { ...base, blockers: [{ key: 'SHIP-90', summary: 'blocked', status: 'To Do', priority: 'High', url: null }] },
    { resolveBlockers: ['SHIP-90'] },
    { ...WEIGHTS, blockerEach: 5 },
    { readyAt: 90, atRiskAt: 60 },
  );
  assert.equal(sim.before.score, 95);
  assert.equal(sim.before.band, 'At risk'); // gate caps Ready
  assert.equal(sim.after.score, 100);
  assert.equal(sim.after.band, 'Ready'); // gate clears
  assert.equal(sim.delta, 5);
});

// --- Live SHIP-1 baseline, ROUND-5 input (3 Des 2026) --------------------
// State on the live site after the Confluence decision page was linked
// (linkedPages 1) and a remote-link PR #1 was added, BEFORE the GitHub-API
// read (fix round 6): blocker SHIP-5 (Highest), 2 of 3 children open, due
// 2026-11-20 overdue, no test evidence; PR #1 state UNKNOWN,
// prsUnknown true. Engine-verified locally 4 Dec 2026 against the live
// engine: score 49, band Not ready. The CURRENT live state (round 6+,
// PR #1 MERGED, prsUnknown false) is locked by the GitHub-API tests
// below; this input is kept as the round-5 regression case, so a future
// engine change fails loudly instead of silently invalidating the
// submission.
const liveShip1 = () => ({
  now: '2026-12-03T15:00:00.000Z',
  issue: { key: 'SHIP-1', summary: 'Payment provider sandbox migration', status: 'Backlog', duedate: '2026-11-20', updated: '2026-12-03T15:30:00.000Z' },
  children: [
    { key: 'SHIP-2', summary: 'Migrate sandbox credentials', status: 'To Do', issuetype: 'Task', assignee: null, labels: [], updated: '2026-12-03T10:00:00.000Z' },
    { key: 'SHIP-3', summary: 'Update webhook endpoints', status: 'To Do', issuetype: 'Task', assignee: null, labels: [], updated: '2026-12-03T10:00:00.000Z' },
    { key: 'SHIP-4', summary: 'Verify sandbox payouts', status: 'Done', issuetype: 'Task', assignee: null, labels: [], updated: '2026-12-03T10:00:00.000Z' },
  ],
  blockers: [{ key: 'SHIP-5', summary: 'Payment provider sandbox down', status: 'Backlog', priority: 'Highest', url: null }],
  pullRequests: [{ id: 'remote-link:https://github.com/HasanAsgap/shipcheck/pull/1', title: 'Fix round 3 (docs)', state: 'UNKNOWN', approved: false, checksFailed: false, url: 'https://github.com/HasanAsgap/shipcheck/pull/1', source: 'remote-link' }],
  prsUnknown: true,
  pages: [{ id: '1441794', title: 'Decision: SHIP-1 ships only after the sandbox migration lands', url: 'https://aldyfitry67.atlassian.net/wiki/spaces/~71202057b019abcc404b0299795e3844a8126a/pages/1441794/Decision+SHIP-1+ships+only+after+the+sandbox+migration+lands', lastUpdated: '2026-12-03T15:30:00.000Z' }],
  assigneeLoad: [],
  comments: [{ createdAt: '2026-12-03T15:34:00.000Z' }],
  notes: ['Pull requests could not be read (dev-status user threw: Authentication Required, app 401).'],
});

test('live SHIP-1 baseline scores 49 (Not ready) with the decision page linked', () => {
  const r = computeReadiness(liveShip1());
  // 15 blocker + 13 open children (2/3) + 15 overdue + 8 no test evidence = 51 -> 49.
  assert.equal(r.score, 49);
  assert.equal(r.band, 'Not ready');
  assert.equal(r.counts.linkedPages, 1);
  assert.equal(r.counts.openPullRequests, 1);
  assert.equal(r.counts.prsFromRemoteLinks, 1);
  assert.equal(r.counts.prsUnknown, true);
  assert.equal(r.findings.some((f) => f.id === 'no-decision-page'), false);
});

test('live SHIP-1 what-if: resolving SHIP-5 lifts 49 to 64 (At risk), gate clears', () => {
  const sim = simulateWhatIf(liveShip1(), { resolveBlockers: ['SHIP-5'] });
  assert.equal(sim.before.score, 49);
  assert.equal(sim.before.band, 'Not ready');
  assert.equal(sim.after.score, 64);
  assert.equal(sim.after.band, 'At risk');
  assert.deepEqual(sim.after.gates, []);
  assert.equal(sim.delta, 15);
  assert.deepEqual(sim.applied, ['Resolve blocker SHIP-5']);
});

test('live SHIP-1: a real dev-status PR, unapproved + failing checks, deducts 18', () => {
  // P0(a) prep for the live PR test (once the dev-status 401 clears):
  // prUnapprovedEach 8 + prFailedChecksEach 10 = 18. Score 49 -> 31.
  const input = liveShip1();
  input.pullRequests = [{ id: 'pr-1', title: 'Fix round 3 (docs)', state: 'OPEN', approved: false, checksFailed: true, url: 'https://github.com/HasanAsgap/shipcheck/pull/1', source: 'dev-status' }];
  input.prsUnknown = false;
  const r = computeReadiness(input);
  assert.equal(r.score, 31);
  assert.equal(r.band, 'Not ready');
  const f = r.findings.find((x) => x.id === 'pull-requests');
  assert.ok(f);
  assert.equal(f.severity, 'high');
  assert.equal(r.counts.prsFromRemoteLinks, 0);
});

test('live SHIP-1: the same real PR approved + checks passing deducts 0; unapproved only deducts 8', () => {
  const approved = liveShip1();
  approved.pullRequests = [{ id: 'pr-1', title: 'Fix round 3 (docs)', state: 'OPEN', approved: true, checksFailed: false, url: 'https://github.com/HasanAsgap/shipcheck/pull/1', source: 'dev-status' }];
  approved.prsUnknown = false;
  assert.equal(computeReadiness(approved).score, 49);
  const unapproved = liveShip1();
  unapproved.pullRequests = [{ id: 'pr-1', title: 'Fix round 3 (docs)', state: 'OPEN', approved: false, checksFailed: false, url: 'https://github.com/HasanAsgap/shipcheck/pull/1', source: 'dev-status' }];
  unapproved.prsUnknown = false;
  assert.equal(computeReadiness(unapproved).score, 41);
});

test('live SHIP-1: a GitHub-API PR (fix round 6, layer D) is judged like a dev-status PR', () => {
  // The dev-status 401 is permanent (dev-status is not a /rest/api/3 path,
  // so Forge tokens can never call it — see README Known limits). Round 6
  // reads PRs straight from api.github.com instead; a github-api PR carries
  // real review state and is deducted exactly like a dev-status PR:
  // 8 unapproved + 10 failed checks = 18, score 49 -> 31.
  const input = liveShip1();
  input.pullRequests = [{ id: 'github:HasanAsgap/shipcheck#14', title: 'Fix round 6 (code)', state: 'OPEN', approved: false, checksFailed: true, url: 'https://github.com/HasanAsgap/shipcheck/pull/14', source: 'github-api' }];
  input.prsUnknown = false;
  const r = computeReadiness(input);
  assert.equal(r.score, 31);
  assert.equal(r.band, 'Not ready');
  assert.equal(r.counts.prsFromRemoteLinks, 0);
  assert.equal(r.counts.prsUnknown, false);
  const f = r.findings.find((x) => x.id === 'pull-requests');
  assert.ok(f);
  assert.equal(f.severity, 'high');
});

test('live SHIP-1: a merged GitHub-API PR (PR #1) is never deducted', () => {
  // PR #1 is closed + merged (verified via gh api 4 Des 2026). The
  // GitHub-API layer maps it to MERGED, and the engine excludes MERGED
  // (and DECLINED) PRs from deductions — the score stays 49.
  const input = liveShip1();
  input.pullRequests = [{ id: 'github:HasanAsgap/shipcheck#1', title: 'Fix round 3 (docs)', state: 'MERGED', approved: false, checksFailed: false, url: 'https://github.com/HasanAsgap/shipcheck/pull/1', source: 'github-api' }];
  input.prsUnknown = false;
  const r = computeReadiness(input);
  assert.equal(r.score, 49);
  assert.equal(r.counts.openPullRequests, 0);
  assert.equal(r.findings.some((x) => x.id === 'pull-requests'), false);
});

test('finding URLs (fix round 8): issue-level findings link the epic, open-children links the first open child', () => {
  const site = 'https://aldyfitry67.atlassian.net';
  const input = {
    now: NOW,
    issue: { ...baseIssue, duedate: '2026-11-20', url: `${site}/browse/SHIP-1` },
    children: [
      { ...child('SHIP-2', 'In Progress'), url: `${site}/browse/SHIP-2` },
      { ...child('SHIP-3', 'In Progress'), url: `${site}/browse/SHIP-3` },
      child('SHIP-4'),
    ],
    blockers: [],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  };
  const r = computeReadiness(input);
  const children = r.findings.find((x) => x.id === 'open-children');
  assert.ok(children);
  assert.equal(children.url, `${site}/browse/SHIP-2`);
  const overdue = r.findings.find((x) => x.id === 'due-overdue');
  assert.ok(overdue);
  assert.equal(overdue.url, `${site}/browse/SHIP-1`);
  const noTest = r.findings.find((x) => x.id === 'no-test-evidence');
  assert.ok(noTest);
  assert.equal(noTest.url, `${site}/browse/SHIP-1`);
});

test('finding URLs stay null when the site URL is unknown (Rovo/MCP without serverInfo)', () => {
  const input = {
    now: NOW,
    issue: { ...baseIssue, duedate: '2026-11-20' },
    children: [{ ...child('SHIP-2', 'In Progress') }, testChild()],
    blockers: [],
    pullRequests: [],
    pages: [page()],
    assigneeLoad: [],
    comments: [],
  };
  const r = computeReadiness(input);
  assert.equal(r.findings.find((x) => x.id === 'open-children').url, null);
  assert.equal(r.findings.find((x) => x.id === 'due-overdue').url, null);
});

test('malformed entries in evidence arrays never crash the engine', () => {
  const r = computeReadiness({
    now: NOW, issue: baseIssue,
    children: [null, undefined, 'junk', 42, child('SHIP-2')],
    blockers: [null], pullRequests: [null], pages: [null, page()],
    assigneeLoad: [null], comments: [null], notes: [null, 7],
  });
  assert.ok(Number.isFinite(r.score) && r.score >= 0 && r.score <= 100);
});

test('malformed incidents and non-array labels/components are dropped, valid incident still collides', () => {
  const r = computeReadiness({
    now: NOW,
    issue: { ...baseIssue, labels: 'api', components: 'api' },
    children: [{ ...child('SHIP-2', 'In Progress'), labels: 'qa', components: ['api'] }, testChild()],
    blockers: [], pullRequests: [], pages: [page()], assigneeLoad: [], comments: [],
    incidents: [null, 'junk', 42, { key: 'INC-1', severity: 'SEV-1', status: 'In Progress', summary: 'down', labels: 'api', components: ['api'] }],
  });
  assert.ok(Number.isFinite(r.score) && r.score >= 0 && r.score <= 100);
  assert.equal(r.counts.openIncidents, 1);
  assert.equal(r.counts.collidingIncidents, 1);
  assert.deepEqual(r.incidents[0].labels, []);
});

test('what-if tolerates null assumptions and null evidence entries (same input the engine accepts)', () => {
  const input = {
    now: NOW, issue: baseIssue,
    children: [null, child('SHIP-2')], blockers: [null], pullRequests: [null],
    pages: [page()], assigneeLoad: [], comments: [],
  };
  const none = simulateWhatIf(input, null);
  assert.equal(none.delta, 0);
  assert.deepEqual(none.applied, []);
  const sim = simulateWhatIf(input, { resolveBlockers: ['SHIP-9'], resolveChildren: ['SHIP-9'], approvePRs: ['9'] });
  assert.equal(sim.delta, 0);
  assert.deepEqual(sim.applied, []);
});

test('non-finite, negative or null weights/bands fall back to defaults, never a NaN score', () => {
  const input = {
    now: NOW, issue: baseIssue, children: [child('SHIP-2'), testChild()],
    blockers: [{ key: 'SHIP-9', summary: 'b', status: 'In Progress', priority: 'High' }],
    pullRequests: [], pages: [page()], assigneeLoad: [], comments: [],
  };
  const expected = computeReadiness(input).score;
  assert.equal(computeReadiness(input, { ...WEIGHTS, blockerEach: NaN }).score, expected);
  assert.equal(computeReadiness(input, { ...WEIGHTS, blockerEach: -50 }).score, expected);
  assert.equal(computeReadiness(input, null, null).score, expected);
  assert.equal(computeReadiness(input, WEIGHTS, { readyAt: NaN, atRiskAt: NaN }).band, computeReadiness(input).band);
  assert.equal(computeReadiness(null).score >= 0, true);
});

test('invalid dates never mask valid stale/overdue evidence', () => {
  const r = computeReadiness({
    now: 'garbage',
    issue: { ...baseIssue, duedate: '2020-01-01', updated: 'garbage' },
    children: [{ ...child('SHIP-2', 'In Progress'), updated: '2020-01-02T00:00:00.000Z' }, testChild()],
    blockers: [], pullRequests: [],
    pages: [page('Decision: ship it', '2020-01-01T00:00:00.000Z'), page('Runbook', 'garbage')],
    assigneeLoad: [{ accountId: 'a', displayName: 'Ana', openCount: '99' }],
    comments: [{ createdAt: 'garbage' }],
  });
  const ids = r.findings.map((f) => f.id);
  assert.ok(ids.includes('due-overdue'), ids.join(','));
  assert.ok(ids.includes('stale-decision-page'), ids.join(','));
  assert.ok(ids.includes('stale-activity'), ids.join(','));
  assert.equal(ids.includes('assignee-overload'), false);
});
