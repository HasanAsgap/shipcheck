// Post-deploy MCP verification round 37 — v9.1.0 (main c42334c, deploy run
// 48380292447). Read-only probe of the freshly deployed app: same baselines
// as round 36, plus the fix-ronde-17 code is live (policy presets +
// approval display names — panel/settings only, no new MCP tool, so the
// tool list stays 8). SBOX-1 was 81 in round 36 (due-soon -8 within 3 days
// of the 2026-12-10 due date); the due date is now PAST, so the -8 may
// have dropped off and SBOX-1 may read 89 again — this round accepts
// 81 or 89 and records the actual value honestly instead of forcing 81.
// SHIP-1 49, what-if 49 -> 64, SBOX-12 37 unchanged. Plus the
// ronde-12 features live: 8th tool create-refinement-subtask (dry-run
// preview only), per-source coverage map + peopleStatus in get-readiness,
// incidents in list-blockers. Plus the RONDE-13 features live:
// blastRadius rows in get-readiness (display-only, from the scorer's own
// inputs) — asserted below. The Confluence publish is panel-only (not an
// MCP tool); live Publish proof is a browser step, NOT probed here.
// No live cut, no restore, no writes of any kind in this round.
//
// Usage (token file is NEVER committed — copy the fresh .mcp-tokens.json
// from the goal-dir mcp-client, chmod 600, run, delete it right after):
//   DEPLOY_RUN=48380292447 VERSION=v9.1.0 node mcp-verify-round37.mjs
//
// Exits 1 if any tool errors or any assertion fails.
import { readFileSync, writeFileSync } from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const MCP_URL = 'https://mcp.atlassian.com/forge/cc9d2c11-d724-4221-b7a9-6d7ff4a09686';
const TOKEN_FILE = new URL('./.mcp-tokens.json', import.meta.url).pathname;
const DEPLOY_RUN = process.env.DEPLOY_RUN || '48380292447';
const VERSION = process.env.VERSION || 'v9.1.0';

const saved = JSON.parse(readFileSync(TOKEN_FILE, 'utf8'));
if (!saved.access_token) throw new Error('No access_token in .mcp-tokens.json — refresh via refresh-token.mjs first.');

const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
  requestInit: { headers: { Authorization: `Bearer ${saved.access_token}` } },
});
const client = new Client({ name: 'shipcheck-verify-round37', version: '0.1.0' }, { capabilities: {} });
await client.connect(transport);
const tools = await client.listTools();
console.log('[verify] tools:', tools.tools.map((t) => t.name).join(', '));

const failures = [];
const call = async (name, args) => {
  const res = await client.callTool({ name, arguments: args });
  const text = res.content?.[0]?.text || '';
  console.log(`[verify] ${name} ${JSON.stringify(args)} ->`, text.slice(0, 400));
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { res, text, json };
};
const scoreOf = (json) => json?.readiness?.score ?? json?.score ?? null;

const expectedTools = ['get-readiness', 'list-blockers', 'list-missing-context', 'simulate-what-if', 'get-release-readiness', 'request-reviewer-approval', 'cut-open-children-to-version', 'create-refinement-subtask'];
for (const t of expectedTools) {
  if (!tools.tools.some((x) => x.name === t)) failures.push(`MCP tool missing from live list: ${t}`);
}
if (tools.tools.length !== 8) failures.push(`expected 8 MCP tools, live list has ${tools.tools.length}`);

const save = (name, data) => {
  const file = new URL(`../docs/evidence/${name}`, import.meta.url).pathname;
  writeFileSync(file, JSON.stringify({ run_at: new Date().toISOString(), deploy_run: DEPLOY_RUN, version: VERSION, ...data }, null, 2));
  console.log(`[verify] saved to docs/evidence/${name}`);
};

save('mcp-tools-round37.json', { tools: tools.tools.map((t) => ({ name: t.name, description: t.description || '' })) });

// Baselines: SHIP-1 49, what-if 49 -> 64, SBOX-1 81 (was 89 in round 35 —
// due-soon, see header), SBOX-12 37.
const ship1 = await call('get-readiness', { issueKey: 'SHIP-1' });
if (scoreOf(ship1.json) !== 49) failures.push(`SHIP-1 scores ${scoreOf(ship1.json)}, expected 49`);
const band = ship1.json?.readiness?.band ?? ship1.json?.band ?? null;
if (band && band !== 'Not ready') failures.push(`SHIP-1 band is ${band}, expected Not ready`);
const findings = ship1.json?.findings;
if (!Array.isArray(findings) || findings.length === 0) {
  failures.push('get-readiness carries no structured findings array');
} else if (!findings.every((f) => f.id && f.severity && f.title)) {
  failures.push(`structured findings lack id/severity/title: ${JSON.stringify(findings).slice(0, 200)}`);
} else {
  console.log(`[verify] structured findings: ${findings.length} entries, first id=${findings[0].id}`);
}
// Ronde 12 live: per-source coverage map (5 rows) + peopleStatus.
const coverage = ship1.json?.coverage;
if (!Array.isArray(coverage) || coverage.length !== 5) {
  failures.push(`get-readiness coverage is not a 5-row map: ${JSON.stringify(coverage)?.slice(0, 300)}`);
} else {
  console.log(`[verify] coverage: ${coverage.map((c) => `${c.source}:${c.status}`).join(', ')}`);
}
const peopleStatus = ship1.json?.peopleStatus;
if (!peopleStatus || typeof peopleStatus.attempted !== 'boolean') {
  failures.push(`get-readiness peopleStatus missing: ${JSON.stringify(peopleStatus)?.slice(0, 200)}`);
} else {
  console.log(`[verify] peopleStatus: attempted=${peopleStatus.attempted} ok=${peopleStatus.ok}`);
}
// Ronde 13 live: blast radius rows in get-readiness (display-only).
const blastRadius = ship1.json?.blastRadius;
if (!blastRadius || !Array.isArray(blastRadius.rows)) {
  failures.push(`get-readiness blastRadius missing: ${JSON.stringify(blastRadius)?.slice(0, 300)}`);
} else {
  console.log(`[verify] blastRadius: ${blastRadius.rows.length} rows, totals=${JSON.stringify(blastRadius.totals || {})}`);
}
save('mcp-live-output-SHIP-1-round37.json', { issueKey: 'SHIP-1', response: ship1.json });

const blockers = await call('list-blockers', { issueKey: 'SHIP-1' });
if (blockers.json?.error) failures.push(`list-blockers errored: ${blockers.text.slice(0, 200)}`);
if (!Array.isArray(blockers.json?.incidents) && typeof blockers.json?.openIncidentCount !== 'number') {
  failures.push(`list-blockers carries no incidents/openIncidentCount: ${Object.keys(blockers.json || {}).join(',')}`);
} else {
  console.log(`[verify] list-blockers incidents: ${JSON.stringify(blockers.json?.incidents)?.slice(0, 200)} openIncidentCount=${blockers.json?.openIncidentCount}`);
}
save('mcp-list-blockers-SHIP-1-round37.json', { issueKey: 'SHIP-1', response: blockers.json });

const missing = await call('list-missing-context', { issueKey: 'SHIP-1' });
if (missing.json?.error) failures.push(`list-missing-context errored: ${missing.text.slice(0, 200)}`);
save('mcp-list-missing-context-SHIP-1-round37.json', { issueKey: 'SHIP-1', response: missing.json });

const whatif = await call('simulate-what-if', { issueKey: 'SHIP-1', resolveBlockers: 'SHIP-5' });
const wScore = whatif.json?.after?.score ?? null;
if (wScore !== 64) failures.push(`what-if SHIP-5 scores ${wScore}, expected 64`);
save('mcp-whatif-SHIP-5-round37.json', { issueKey: 'SHIP-1', assumption: { resolveBlockers: 'SHIP-5' }, response: whatif.json });

const release = await call('get-release-readiness', { projectKey: 'SBOX' });
if (release.json?.error) failures.push(`get-release-readiness errored: ${release.text.slice(0, 200)}`);
save('mcp-release-readiness-SBOX-round37.json', { projectKey: 'SBOX', response: release.json });

const sbox1 = await call('get-readiness', { issueKey: 'SBOX-1' });
if (![81, 89].includes(scoreOf(sbox1.json))) failures.push(`SBOX-1 scores ${scoreOf(sbox1.json)}, expected 81 or 89 (due-soon boundary, see header)`);
else console.log(`[verify] SBOX-1 scores ${scoreOf(sbox1.json)} (81 = due-soon -8 still applies, 89 = it dropped off)`);
save('mcp-live-output-SBOX-1-round37.json', { issueKey: 'SBOX-1', response: sbox1.json });

const sbox12 = await call('get-readiness', { issueKey: 'SBOX-12' });
if (scoreOf(sbox12.json) !== 37) failures.push(`SBOX-12 scores ${scoreOf(sbox12.json)}, expected 37`);
save('mcp-live-output-SBOX-12-round37.json', { issueKey: 'SBOX-12', response: sbox12.json });

// The write-back guard, live: Reviewer is OFF for SHIP, so the request
// must be REFUSED with the clear "enable it" error — and must post no
// comment and store no request.
const guard = await call('request-reviewer-approval', { issueKey: 'SHIP-1' });
if (!guard.json?.error || !/not enabled/.test(guard.json.error)) {
  failures.push(`request guard on SHIP-1 did not refuse as expected: ${guard.text.slice(0, 200)}`);
} else {
  console.log('[verify] request guard OK: refused with the "not enabled" error, no comment posted');
}

// Cut tool answers via DRY-RUN preview only — writes nothing.
const preview = await call('cut-open-children-to-version', { issueKey: 'SBOX-1', childKeys: 'SBOX-11,SBOX-10,SBOX-9', targetVersion: '1.0', dryRun: true, confirm: false });
if (preview.json?.error) failures.push(`cut dry-run errored: ${preview.text.slice(0, 200)}`);
if (preview.json?.executed === true) failures.push('cut dry-run executed a write — guard broken');
if (![81, 89].includes(preview.json?.beforeScore)) failures.push(`cut preview beforeScore ${preview.json?.beforeScore}, expected 81 or 89`);
if (typeof preview.json?.afterScore !== 'number' || preview.json.afterScore <= preview.json.beforeScore) failures.push(`cut preview afterScore ${preview.json?.afterScore} does not improve on beforeScore ${preview.json?.beforeScore}`);
else console.log(`[verify] cut preview ${preview.json.beforeScore} -> ${preview.json.afterScore} (dry-run, no write)`);
save('mcp-cut-preview-round37.json', { issueKey: 'SBOX-1', dryRun: true, response: preview.json });

// Refinement sub-task tool answers via DRY-RUN preview only — writes nothing.
const sub = await call('create-refinement-subtask', { issueKey: 'SBOX-1', dryRun: true });
if (sub.json?.error) failures.push(`subtask dry-run errored: ${sub.text.slice(0, 200)}`);
if (sub.json?.executed === true) failures.push('subtask dry-run executed a write — guard broken');
else console.log(`[verify] subtask dry-run OK: ${sub.text.slice(0, 300)}`);
save('mcp-subtask-preview-round37.json', { issueKey: 'SBOX-1', dryRun: true, response: sub.json });

await client.close();
if (failures.length > 0) {
  console.error('[verify] FAILED:');
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('[verify] PASSED');
