// Unit tests for the Admin Setup Status card (fix round 19) — run with
// `npm test` (node:test, no deps). Every live dependency is stubbed;
// the real KVS / gate / MCP paths are exercised only after deploy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load as yamlLoad } from 'js-yaml';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { checkSetupStatus, probeKvs, setupProbeKey, SEED_WORKFLOW_URL, MCP_TOOL_COUNT } from './setup.js';

const mapStore = (initial = {}) => {
  const m = new Map(Object.entries(initial));
  return {
    get: async (k) => m.get(k),
    set: async (k, v) => { m.set(k, v); },
    delete: async (k) => { m.delete(k); },
    has: (k) => m.has(k),
    _map: m,
  };
};

const healthyDeps = (overrides = {}) => ({
  store: mapStore(),
  getGateModeFn: async () => ({ mode: 'warn', source: 'kvs' }),
  getGateLastRunFn: async () => ({ at: '2026-12-04T15:00:00.000Z', issueKey: 'SHIP-1', result: true }),
  getGithubPatStatusFn: async () => ({ configured: false }),
  getReleaseReadinessFn: async () => ({
    projectKey: 'SHIP',
    epics: [{ key: 'SHIP-1', score: 49, band: 'Not ready' }],
    rollup: [],
  }),
  ...overrides,
});

test('probeKvs: writes, reads back and deletes the marker', async () => {
  const store = mapStore();
  const r = await probeKvs('SHIP', store);
  assert.equal(r.ok, true);
  assert.equal(store.has(setupProbeKey('SHIP')), false);
});

test('probeKvs: a delete failure is reported, not hidden', async () => {
  const store = mapStore();
  store.delete = async () => { throw new Error('kvs down'); };
  const r = await probeKvs('SHIP', store);
  assert.equal(r.ok, true);
  assert.equal(r.leftover, true);
  assert.match(r.error, /could not be deleted/i);
});

test('probeKvs: a failing store reports ok:false', async () => {
  const store = { get: async () => { throw new Error('kvs down'); }, set: async () => { throw new Error('kvs down'); }, delete: async () => {} };
  const r = await probeKvs('SHIP', store);
  assert.equal(r.ok, false);
  assert.match(r.error, /KVS probe failed/);
});

test('checkSetupStatus: a healthy demo site reports all checks green', async () => {
  const r = await checkSetupStatus('SHIP', healthyDeps());
  assert.equal(r.ok, true);
  assert.equal(r.allOk, true);
  assert.equal(r.validator.installed, true);
  assert.equal(r.validator.mode, 'warn');
  assert.equal(r.kvs.ok, true);
  assert.equal(r.githubPat.configured, false);
  assert.equal(r.mcp.ok, true);
  assert.equal(r.mcp.tools, MCP_TOOL_COUNT);
  // Pin the real number: eight tools are declared under rovo:mcp in
  // manifest.yml (round 22 added request-reviewer-approval, round 29
  // added cut-open-children-to-version, ronde 12 added
  // create-refinement-subtask). The old value 5 survived from round 19
  // until round 28 caught the stale Setup card text, and the old value 7
  // survived ronde 12 until fix round 13 caught it — the deployed v8.5.0
  // card printed "7 tools answer" while the app has 8. If a ninth tool
  // ships, update the constant in setup.js AND this line together.
  assert.equal(MCP_TOOL_COUNT, 8);
  assert.equal(r.mcp.epics, 1);
  assert.equal(r.checks.length, 6);
  assert.ok(r.checks.every((c) => c.ok));
  assert.match(r.seeder.workflowUrl, /seed-demo\.yml/);
  assert.equal(r.seeder.workflowUrl, SEED_WORKFLOW_URL);
});

// Fix round 13: the pin above is self-consistent — it passes while the
// constant is wrong, as ronde 12 proved (7 pinned, 8 declared). Derive
// the count from manifest.yml itself so the next tool cannot drift the
// Setup card again: the manifest is the source of truth for what
// rovo:mcp exposes, and this test fails the moment the two disagree.
test('MCP_TOOL_COUNT equals the tools declared under rovo:mcp in manifest.yml', () => {
  const manifest = yamlLoad(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'manifest.yml'), 'utf8'));
  const declared = manifest.modules['rovo:mcp'][0].tools;
  assert.equal(declared.length, MCP_TOOL_COUNT);
  assert.ok(declared.includes('create-refinement-subtask'));
  assert.deepEqual([...declared].sort(), [
    'create-refinement-subtask',
    'cut-open-children-to-version',
    'get-readiness',
    'get-release-readiness',
    'list-blockers',
    'list-missing-context',
    'request-reviewer-approval',
    'simulate-what-if',
  ]);
});

test('checkSetupStatus: a clean site (validator never ran) fails only that check', async () => {
  const r = await checkSetupStatus('CLEAN', healthyDeps({ getGateLastRunFn: async () => null }));
  assert.equal(r.ok, true);
  assert.equal(r.allOk, false);
  assert.equal(r.validator.installed, false);
  const v = r.checks.find((c) => c.id === 'validator');
  assert.equal(v.ok, false);
  assert.match(v.detail, /Never run/);
  assert.ok(r.checks.filter((c) => c.id !== 'validator').every((c) => c.ok));
});

test('checkSetupStatus: an MCP error is reported, not thrown', async () => {
  const r = await checkSetupStatus('SHIP', healthyDeps({
    getReleaseReadinessFn: async () => ({ error: 'Could not list epics in SHIP: JQL failed (400)' }),
  }));
  assert.equal(r.ok, true);
  assert.equal(r.allOk, false);
  assert.equal(r.mcp.ok, false);
  assert.match(r.mcp.detail, /JQL failed/);
  const m = r.checks.find((c) => c.id === 'mcp');
  assert.equal(m.ok, false);
});

test('checkSetupStatus: a clean site with zero epics still answers MCP ok', async () => {
  const r = await checkSetupStatus('CLEAN', healthyDeps({
    getGateLastRunFn: async () => null,
    getReleaseReadinessFn: async () => ({ projectKey: 'CLEAN', epics: [], rollup: [] }),
  }));
  assert.equal(r.mcp.ok, true);
  assert.equal(r.mcp.epics, 0);
  assert.match(r.mcp.detail, /no epics yet/);
});

test('checkSetupStatus: no project key is an error, never a throw', async () => {
  const r = await checkSetupStatus('', healthyDeps());
  assert.equal(r.ok, false);
  assert.match(r.error, /Which project/);
});

// Fix round 20: the validator detail used to interpolate the last-run
// marker OBJECT, printing "Last run [object Object]". It now formats
// the marker like the settings page does.
test('checkSetupStatus: validator detail formats the last-run marker, never "[object Object]"', async () => {
  const r = await checkSetupStatus('SBOX', healthyDeps({
    getGateLastRunFn: async () => ({ updatedAt: Date.parse('2026-12-05T01:22:06.000Z'), issueKey: 'SBOX-12', mode: 'warn', decision: 'warn' }),
  }));
  const v = r.checks.find((c) => c.id === 'validator');
  assert.equal(v.ok, true);
  assert.match(v.detail, /Last run /);
  assert.match(v.detail, /SBOX-12/);
  assert.match(v.detail, /decision warn/);
  assert.match(v.detail, /\(mode warn\)/);
  assert.match(v.detail, /2026/);
  assert.doesNotMatch(v.detail, /\[object Object\]/);
  assert.doesNotMatch(v.detail, /undefined/);
});

test('checkSetupStatus: validator detail degrades gracefully on a legacy marker shape', async () => {
  const r = await checkSetupStatus('SHIP', healthyDeps({
    getGateLastRunFn: async () => ({ at: '2026-12-04T15:00:00.000Z', issueKey: 'SHIP-1', result: true }),
  }));
  const v = r.checks.find((c) => c.id === 'validator');
  assert.equal(v.ok, true);
  assert.match(v.detail, /SHIP-1/);
  assert.doesNotMatch(v.detail, /\[object Object\]/);
  assert.doesNotMatch(v.detail, /undefined/);
});

test('checkSetupStatus: an empty last-run marker falls back to a plain sentence', async () => {
  const r = await checkSetupStatus('SHIP', healthyDeps({ getGateLastRunFn: async () => ({}) }));
  const v = r.checks.find((c) => c.id === 'validator');
  assert.equal(v.ok, true);
  assert.match(v.detail, /The validator has run here/);
  assert.doesNotMatch(v.detail, /\[object Object\]/);
});
