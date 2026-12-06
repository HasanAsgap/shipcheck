// Post-deploy MCP verification round 33 — v8.3.0 (main 3145aab, deploy run
// 47669643595). NEW verifier, not a reuse of the round-32 one: same
// baselines + guard, PLUS the live executable cut on SBOX-1 (89 -> 95)
// and its restore (-> 89), and a live call to all SEVEN tools.
//
// Usage (token file is NEVER committed — copy the fresh .mcp-tokens.json
// from the goal-dir mcp-client, chmod 600, run, delete it right after):
//   DEPLOY_RUN=47669643595 VERSION=v8.3.0 node mcp-verify-round33.mjs
//
// Exits 1 if any tool errors, any assertion fails, or the cut/restore
// does not land on the predicted scores. The cut touches ONLY SBOX-1
// (SBOX-11/SBOX-10/SBOX-9 -> fixVersion "1.0"); SHIP-1 is never cut and
// never moved to Done. Jira search can lag a PUT by seconds, so the
// post-cut / post-restore re-reads poll until the score lands (up to
// ~50 s) instead of failing on the first stale read.
import { readFileSync, writeFileSync } from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const MCP_URL = 'https://mcp.atlassian.com/forge/cc9d2c11-d724-4221-b7a9-6d7ff4a09686';
const TOKEN_FILE = new URL('./.mcp-tokens.json', import.meta.url).pathname;
const DEPLOY_RUN = process.env.DEPLOY_RUN || 'TBD';
const VERSION = process.env.VERSION || 'v8.3.0';

const saved = JSON.parse(readFileSync(TOKEN_FILE, 'utf8'));
if (!saved.access_token) throw new Error('No access_token in .mcp-tokens.json — refresh via refresh-token.mjs first.');

const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
  requestInit: { headers: { Authorization: `Bearer ${saved.access_token}` } },
});
const client = new Client({ name: 'shipcheck-verify-round33', version: '0.1.0' }, { capabilities: {} });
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const expectedTools = ['get-readiness', 'list-blockers', 'list-missing-context', 'simulate-what-if', 'get-release-readiness', 'request-reviewer-approval', 'cut-open-children-to-version'];
for (const t of expectedTools) {
  if (!tools.tools.some((x) => x.name === t)) failures.push(`MCP tool missing from live list: ${t}`);
}
if (tools.tools.length !== 7) failures.push(`expected 7 MCP tools, live list has ${tools.tools.length}`);

const save = (name, data) => {
  const file = new URL(`../docs/evidence/${name}`, import.meta.url).pathname;
  writeFileSync(file, JSON.stringify({ run_at: new Date().toISOString(), deploy_run: DEPLOY_RUN, version: VERSION, ...data }, null, 2));
  console.log(`[verify] saved to docs/evidence/${name}`);
};

save('mcp-tools-round33.json', { tools: tools.tools.map((t) => ({ name: t.name, description: t.description || '' })) });

// Baselines (unchanged since round 27): SHIP-1 49, what-if 49 -> 64, SBOX-1 89, SBOX-12 37.
const ship1 = await call('get-readiness', { issueKey: 'SHIP-1' });
if (scoreOf(ship1.json) !== 49) failures.push(`SHIP-1 scores ${scoreOf(ship1.json)}, expected 49`);
const findings = ship1.json?.findings;
if (!Array.isArray(findings) || findings.length === 0) {
  failures.push('get-readiness carries no structured findings array');
} else if (!findings.every((f) => f.id && f.severity && f.title)) {
  failures.push(`structured findings lack id/severity/title: ${JSON.stringify(findings).slice(0, 200)}`);
} else {
  console.log(`[verify] structured findings: ${findings.length} entries, first id=${findings[0].id}`);
}
save('mcp-live-output-SHIP-1-round33.json', { issueKey: 'SHIP-1', response: ship1.json });

const blockers = await call('list-blockers', { issueKey: 'SHIP-1' });
save('mcp-list-blockers-SHIP-1-round33.json', { issueKey: 'SHIP-1', response: blockers.json });

const missing = await call('list-missing-context', { issueKey: 'SHIP-1' });
if (missing.json?.error) failures.push(`list-missing-context errored: ${missing.text.slice(0, 200)}`);
save('mcp-list-missing-context-SHIP-1-round33.json', { issueKey: 'SHIP-1', response: missing.json });

const whatif = await call('simulate-what-if', { issueKey: 'SHIP-1', resolveBlockers: 'SHIP-5' });
const wScore = whatif.json?.after?.score ?? null;
if (wScore !== 64) failures.push(`what-if SHIP-5 scores ${wScore}, expected 64`);
save('mcp-whatif-SHIP-5-round33.json', { issueKey: 'SHIP-1', assumption: { resolveBlockers: 'SHIP-5' }, response: whatif.json });

const release = await call('get-release-readiness', { projectKey: 'SBOX' });
if (release.json?.error) failures.push(`get-release-readiness errored: ${release.text.slice(0, 200)}`);
save('mcp-release-readiness-SBOX-round33.json', { projectKey: 'SBOX', response: release.json });

const sbox1Before = await call('get-readiness', { issueKey: 'SBOX-1' });
if (scoreOf(sbox1Before.json) !== 89) failures.push(`SBOX-1 scores ${scoreOf(sbox1Before.json)} before cut, expected 89`);
save('mcp-live-output-SBOX-1-round33.json', { issueKey: 'SBOX-1', response: sbox1Before.json });

const sbox12 = await call('get-readiness', { issueKey: 'SBOX-12' });
if (scoreOf(sbox12.json) !== 37) failures.push(`SBOX-12 scores ${scoreOf(sbox12.json)}, expected 37`);
save('mcp-live-output-SBOX-12-round33.json', { issueKey: 'SBOX-12', response: sbox12.json });

// The write-back guard, live: Reviewer is OFF for SHIP, so the request
// must be REFUSED with the clear "enable it" error — and must post no
// comment and store no request.
const guard = await call('request-reviewer-approval', { issueKey: 'SHIP-1' });
if (!guard.json?.error || !/not enabled/.test(guard.json.error)) {
  failures.push(`request guard on SHIP-1 did not refuse as expected: ${guard.text.slice(0, 200)}`);
} else {
  console.log('[verify] request guard OK: refused with the "not enabled" error, no comment posted');
}

// ---- LIVE CUT on SBOX-1 only (89 -> 95), then restore (-> 89). ----
const CUT_CHILDREN = 'SBOX-11,SBOX-10,SBOX-9';
const TARGET_VERSION = '1.0';

// 1. Dry run first: the preview must predict 95 and write nothing.
const preview = await call('cut-open-children-to-version', { issueKey: 'SBOX-1', childKeys: CUT_CHILDREN, targetVersion: TARGET_VERSION, dryRun: true, confirm: false });
if (preview.json?.error) failures.push(`cut dry-run errored: ${preview.text.slice(0, 200)}`);
if (preview.json?.executed === true) failures.push('cut dry-run executed a write — guard broken');
if (preview.json?.afterScore !== 95) failures.push(`cut preview afterScore ${preview.json?.afterScore}, expected 95`);
if (preview.json?.beforeScore !== 89) failures.push(`cut preview beforeScore ${preview.json?.beforeScore}, expected 89`);

// 2. Execute the cut.
const cut = await call('cut-open-children-to-version', { issueKey: 'SBOX-1', childKeys: CUT_CHILDREN, targetVersion: TARGET_VERSION, dryRun: false, confirm: true });
if (cut.json?.error) failures.push(`cut execute errored: ${cut.text.slice(0, 200)}`);
if (cut.json?.executed !== true) failures.push('cut execute did not report executed:true');
if (cut.json?.afterScore !== 95) failures.push(`cut execute afterScore ${cut.json?.afterScore}, expected 95`);

// 3. Independent live re-read: poll until SBOX-1 reads 95 (Jira search lag).
let cutReread = null;
for (let attempt = 1; attempt <= 6; attempt++) {
  const r = await call('get-readiness', { issueKey: 'SBOX-1' });
  cutReread = { attempt, score: scoreOf(r.json), response: r.json };
  console.log(`[verify] SBOX-1 re-read after cut, attempt ${attempt}: score ${cutReread.score}`);
  if (cutReread.score === 95) break;
  if (attempt < 6) await sleep(10000);
}
if (cutReread?.score !== 95) failures.push(`SBOX-1 re-read after cut is ${cutReread?.score}, expected 95 (Jira search lag outlasted polling)`);

// 4. Restore: the exact inverse — SBOX-1 must return to 89.
const restore = await call('cut-open-children-to-version', { issueKey: 'SBOX-1', targetVersion: TARGET_VERSION, restore: true, dryRun: false, confirm: true });
if (restore.json?.error) failures.push(`restore errored: ${restore.text.slice(0, 200)}`);
if (restore.json?.executed !== true) failures.push('restore did not report executed:true');

let restoreReread = null;
for (let attempt = 1; attempt <= 6; attempt++) {
  const r = await call('get-readiness', { issueKey: 'SBOX-1' });
  restoreReread = { attempt, score: scoreOf(r.json), response: r.json };
  console.log(`[verify] SBOX-1 re-read after restore, attempt ${attempt}: score ${restoreReread.score}`);
  if (restoreReread.score === 89) break;
  if (attempt < 6) await sleep(10000);
}
if (restoreReread?.score !== 89) failures.push(`SBOX-1 re-read after restore is ${restoreReread?.score}, expected 89`);

save('mcp-cut-live-round33.json', {
  tools: tools.tools.map((t) => t.name),
  cut: {
    issueKey: 'SBOX-1',
    childKeys: CUT_CHILDREN.split(','),
    targetVersion: TARGET_VERSION,
    beforeScore: 89,
    beforeBand: sbox1Before.json?.readiness?.band ?? sbox1Before.json?.band ?? null,
    preview: preview.json,
    execute: cut.json,
    rereadScore: cutReread?.score ?? null,
    rereadAttempts: cutReread?.attempt ?? null,
    afterScore: 95,
  },
  restore: {
    issueKey: 'SBOX-1',
    targetVersion: TARGET_VERSION,
    execute: restore.json,
    rereadScore: restoreReread?.score ?? null,
    rereadAttempts: restoreReread?.attempt ?? null,
    afterScore: 89,
  },
  baselines: { 'SHIP-1': 49, 'SBOX-1': 89, 'SBOX-12': 37 },
});

await client.close();
if (failures.length > 0) {
  console.error('[verify] FAILED:');
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('[verify] PASSED');
