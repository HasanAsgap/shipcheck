// Post-deploy MCP verification round 41 — live 508bb32, deploy run 48611248010
// (~01:03 WIB, 11 Des 2026). Baselines VERIFIED LIVE in round 40 (v9.3.1,
// ~00:55 WIB) and re-asserted here: SHIP-1 41 (PR #120 linked — 2 PRs read
// live, 1 open unapproved, -8; finding pull-requests present), what-if
// SHIP-5 41 -> 56 (delta +15), SBOX-1 74, SBOX-12 37, cut preview 74 -> 80.
// UJI UTAMA #1 — fix #7 (commit 9f45fce, in main 508bb32, NOW DEPLOYED):
// no-arg --request on SBOX-1 (a pending request exists) must return
// already-pending (Test User 1, commentId 10075), NOT "No one to ask".
// If it still refuses "No one to ask", that is a REGRESSION — recorded
// hard with the exact response.
// UJI UTAMA #2 — fix #2 (commit 9f45fce, NOW DEPLOYED) + browser component
// assignment (SHIP-5 -> Payments, SHIP-2 -> Payments, SHIP-3 -> Webhooks):
// blast radius rows must be per component — Payments: Open SHIP-2,
// Blockers SHIP-5; Webhooks: Open SHIP-3. No "No component" row.
// peopleStatus in round 40 was attempted=false ok=false (round 39
// true/true) — recorded as-is in round 41, no value asserted.
// Read-only + dry-run + explicit already-pending only. No approval
// request/comment/cut is created; no Jira/Confluence state is changed.
//
// Usage (token file is NEVER committed — copy the fresh .mcp-tokens.json
// from the goal-dir mcp-client, chmod 600, run, delete it right after):
//   DEPLOY_RUN=<run> VERSION=<vX.Y.Z> node mcp-verify-round41.mjs
//
// Exits 1 if any tool errors or any assertion fails.
import { readFileSync, writeFileSync } from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const MCP_URL = 'https://mcp.atlassian.com/forge/cc9d2c11-d724-4221-b7a9-6d7ff4a09686';
const TOKEN_FILE = new URL('./.mcp-tokens.json', import.meta.url).pathname;
const DEPLOY_RUN = process.env.DEPLOY_RUN || '';
const VERSION = process.env.VERSION || '';
if (!DEPLOY_RUN || !VERSION) throw new Error('Set DEPLOY_RUN and VERSION env vars (never guess them).');

const saved = JSON.parse(readFileSync(TOKEN_FILE, 'utf8'));
if (!saved.access_token) throw new Error('No access_token in .mcp-tokens.json — refresh via refresh-token.mjs first.');

const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
  requestInit: { headers: { Authorization: `Bearer ${saved.access_token}` } },
});
const client = new Client({ name: 'shipcheck-verify-round41', version: '0.1.0' }, { capabilities: {} });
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

save('mcp-tools-round41.json', { tools: tools.tools.map((t) => ({ name: t.name, description: t.description || '' })) });

// Baselines: SHIP-1 49, what-if 49 -> 64, SBOX-1 74, SBOX-12 37.
const ship1 = await call('get-readiness', { issueKey: 'SHIP-1' });
if (scoreOf(ship1.json) !== 41) failures.push(`SHIP-1 scores ${scoreOf(ship1.json)}, expected 41 (PR #120 linked: -8 unapproved PR)`);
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
// UJI UTAMA #2 (ronde 41): fix #2 live + components assigned in Jira
// (SHIP-5 -> Payments, SHIP-2 -> Payments, SHIP-3 -> Webhooks) — rows
// must be per component: Payments Open SHIP-2 / Blockers SHIP-5,
// Webhooks Open SHIP-3. No "No component" row may remain.
const blastRadius = ship1.json?.blastRadius;
if (!blastRadius || !Array.isArray(blastRadius.rows)) {
  failures.push(`get-readiness blastRadius missing: ${JSON.stringify(blastRadius)?.slice(0, 300)}`);
} else {
  console.log(`[verify] blastRadius: ${blastRadius.rows.length} rows, totals=${JSON.stringify(blastRadius.totals || {})}`);
  console.log(`[verify] blastRadius rows: ${JSON.stringify(blastRadius.rows)}`);
  const rows = blastRadius.rows;
  if (rows.some((r) => r.component === 'No component')) {
    failures.push(`BLAST RADIUS REGRESSION (fix #2 not live): still a "No component" row: ${JSON.stringify(rows)}`);
  }
  const pay = rows.find((r) => r.component === 'Payments');
  const web = rows.find((r) => r.component === 'Webhooks');
  if (!pay) failures.push(`BLAST RADIUS FAIL: no Payments row: ${JSON.stringify(rows)}`);
  else {
    if (!pay.openChildren?.includes('SHIP-2')) failures.push(`BLAST RADIUS FAIL: Payments openChildren=${JSON.stringify(pay.openChildren)}, expected to include SHIP-2`);
    if (!pay.blockers?.includes('SHIP-5')) failures.push(`BLAST RADIUS FAIL: Payments blockers=${JSON.stringify(pay.blockers)}, expected to include SHIP-5`);
  }
  if (!web) failures.push(`BLAST RADIUS FAIL: no Webhooks row: ${JSON.stringify(rows)}`);
  else if (!web.openChildren?.includes('SHIP-3')) failures.push(`BLAST RADIUS FAIL: Webhooks openChildren=${JSON.stringify(web.openChildren)}, expected to include SHIP-3`);
  if (rows.length !== 2) failures.push(`BLAST RADIUS FAIL: ${rows.length} rows, expected 2 (Payments + Webhooks)`);
}
// Ronde 19 live: the response records which weights/bands scored this epic
// (defaults unless a project admin customized them) + the sevHardGate
// setting. Recorded, not asserted to a value — the WRITE proof is a
// browser step. But the sev gate must be OFF by default: no
// sev-incident-block gate may appear in the default response.
const configMeta = ship1.json?.config ?? ship1.json?.readiness?.config ?? null;
console.log(`[verify] config metadata in response: ${JSON.stringify(configMeta)?.slice(0, 400) ?? '(none — tool does not expose it)'}`);
const gates = ship1.json?.readiness?.gates ?? ship1.json?.gates ?? [];
if (Array.isArray(gates) && gates.some((g) => g.id === 'sev-incident-block')) {
  failures.push('sev-incident-block gate fires by default — sevHardGate must default to off');
} else {
  console.log(`[verify] gates: ${JSON.stringify(gates.map((g) => g.id))} (no sev gate by default, as required)`);
}
save('mcp-live-output-SHIP-1-round41.json', { issueKey: 'SHIP-1', response: ship1.json });

const blockers = await call('list-blockers', { issueKey: 'SHIP-1' });
if (blockers.json?.error) failures.push(`list-blockers errored: ${blockers.text.slice(0, 200)}`);
if (!Array.isArray(blockers.json?.incidents) && typeof blockers.json?.openIncidentCount !== 'number') {
  failures.push(`list-blockers carries no incidents/openIncidentCount: ${Object.keys(blockers.json || {}).join(',')}`);
} else {
  console.log(`[verify] list-blockers incidents: ${JSON.stringify(blockers.json?.incidents)?.slice(0, 200)} openIncidentCount=${blockers.json?.openIncidentCount}`);
}
save('mcp-list-blockers-SHIP-1-round41.json', { issueKey: 'SHIP-1', response: blockers.json });

const missing = await call('list-missing-context', { issueKey: 'SHIP-1' });
if (missing.json?.error) failures.push(`list-missing-context errored: ${missing.text.slice(0, 200)}`);
save('mcp-list-missing-context-SHIP-1-round41.json', { issueKey: 'SHIP-1', response: missing.json });

const whatif = await call('simulate-what-if', { issueKey: 'SHIP-1', resolveBlockers: 'SHIP-5' });
const wScore = whatif.json?.after?.score ?? null;
const wBefore = whatif.json?.before?.score ?? null;
if (wBefore !== 41) failures.push(`what-if SHIP-5 before-score is ${wBefore}, expected 41 (live SHIP-1 with PR #120 linked)`);
if (wScore !== 56) failures.push(`what-if SHIP-5 scores ${wScore}, expected 56 (41 + 15 — the same +15 as 49 -> 64 on the pre-PR baseline)`);
save('mcp-whatif-SHIP-5-round41.json', { issueKey: 'SHIP-1', assumption: { resolveBlockers: 'SHIP-5' }, response: whatif.json });

const release = await call('get-release-readiness', { projectKey: 'SBOX' });
if (release.json?.error) failures.push(`get-release-readiness errored: ${release.text.slice(0, 200)}`);
save('mcp-release-readiness-SBOX-round41.json', { projectKey: 'SBOX', response: release.json });

const sbox1 = await call('get-readiness', { issueKey: 'SBOX-1' });
if (scoreOf(sbox1.json) !== 74) failures.push(`SBOX-1 scores ${scoreOf(sbox1.json)}, expected 74 (due date past: due-soon -8 dropped, due-overdue -15 fired — see header)`);
else console.log(`[verify] SBOX-1 scores 74 (due-overdue -15, due-soon dropped)`);
save('mcp-live-output-SBOX-1-round41.json', { issueKey: 'SBOX-1', response: sbox1.json });

const sbox12 = await call('get-readiness', { issueKey: 'SBOX-12' });
if (scoreOf(sbox12.json) !== 37) failures.push(`SBOX-12 scores ${scoreOf(sbox12.json)}, expected 37`);
save('mcp-live-output-SBOX-12-round41.json', { issueKey: 'SBOX-12', response: sbox12.json });

// The write-back guard, live: Reviewer is OFF for SHIP, so the request
// must be REFUSED with the clear "enable it" error — and must post no
// comment and store no request.
const guard = await call('request-reviewer-approval', { issueKey: 'SHIP-1' });
if (!guard.json?.error || !/not enabled/.test(guard.json.error)) {
  failures.push(`request guard on SHIP-1 did not refuse as expected: ${guard.text.slice(0, 200)}`);
} else {
  console.log('[verify] request guard OK: refused with the "not enabled" error, no comment posted');
}

// Display-name proof, live. Two calls:
// (a) No reviewer given: the ronde-20 fix #7 (pending-check BEFORE
//     the shortlist pick) is NOW DEPLOYED (508bb32, run 48611248010),
//     so no-arg on SBOX-1 must return the existing pending request
//     (already-pending, Test User 1, commentId 10075) — the "No one
//     to ask" guard #3 in src/actions.js only fires when NO pending
//     request exists and the shortlist is empty.
// (b) Explicit reviewer (Test User 1, 712020:8a552c05-abc6-4c48-b74f-
//     2f11fc1a7273 — the same call the Inspector beat7 and the agent
//     session make): returns the EXISTING pending request
//     (already-pending since 7 Dec, commentId 10075). The response must
//     carry the reviewer's DISPLAY name — never the raw accountId.
//     Status must be 'already-pending': a 'requested' here would mean
//     the 7 Dec record is gone and a duplicate comment was posted.
const REVIEWER_TEST_USER_1 = '712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273';
// UJI UTAMA #1 (ronde 41): fix #7 LIVE — no-arg --request on SBOX-1
// (pending request exists) must return already-pending (Test User 1,
// commentId 10075), NOT "No one to ask". A "No one to ask" refusal here
// is a REGRESSION of the deployed fix.
const noArg = await call('request-reviewer-approval', { issueKey: 'SBOX-1' });
if (noArg.json?.error && /No one to ask/.test(noArg.json.error)) {
  failures.push(`NO-ARG REGRESSION (fix #7 NOT live): still refuses "No one to ask": ${noArg.text.slice(0, 500)}`);
} else if (noArg.json?.status !== 'already-pending') {
  failures.push(`no-arg request on SBOX-1 status is ${noArg.json?.status}, expected already-pending: ${noArg.text.slice(0, 300)}`);
} else {
  const naReviewer = noArg.json?.requestedReviewer ?? null;
  const naComment = String(noArg.json?.commentId ?? '');
  if (naReviewer?.name !== 'Test User 1') failures.push(`no-arg already-pending reviewer is ${JSON.stringify(naReviewer?.name)}, expected "Test User 1"`);
  if (naComment !== '10075') failures.push(`no-arg already-pending commentId is ${naComment}, expected 10075`);
  if (failures.length === 0 || true) console.log(`[verify] no-arg fix #7 LIVE: already-pending Test User 1 / commentId ${naComment}`);
}
const req = await call('request-reviewer-approval', { issueKey: 'SBOX-1', reviewerAccountId: REVIEWER_TEST_USER_1 });
const reqReviewer = req.json?.requestedReviewer ?? null;
const reqStatus = req.json?.status ?? null;
console.log(`[verify] SBOX-1 request status=${reqStatus} commentId=${req.json?.commentId} reviewer=${JSON.stringify(reqReviewer)?.slice(0, 200)}`);
if (reqStatus !== 'already-pending') failures.push(`SBOX-1 request status is ${reqStatus}, expected already-pending (a new 'requested' would mean the 7 Dec record is gone + a duplicate comment was posted)`);
if (String(req.json?.commentId ?? '') !== '10075') failures.push(`SBOX-1 request commentId is ${req.json?.commentId}, expected 10075 (the 7 Dec request)`);
if (reqReviewer) {
  if (reqReviewer.accountId !== REVIEWER_TEST_USER_1) failures.push(`requestedReviewer.accountId is ${reqReviewer.accountId}, expected ${REVIEWER_TEST_USER_1}`);
  if (reqReviewer.name !== 'Test User 1') failures.push(`requestedReviewer.name is ${JSON.stringify(reqReviewer.name)}, expected "Test User 1"`);
  else console.log(`[verify] display name OK: ${reqReviewer.name}`);
} else {
  failures.push(`request-reviewer-approval on SBOX-1 returned no requestedReviewer: ${req.text.slice(0, 300)}`);
}
save('mcp-request-SBOX-1-round41.json', { issueKey: 'SBOX-1', reviewerAccountId: REVIEWER_TEST_USER_1, noArgResponse: noArg.json, response: req.json });

// Cut tool answers via DRY-RUN preview only — writes nothing.
const preview = await call('cut-open-children-to-version', { issueKey: 'SBOX-1', childKeys: 'SBOX-11,SBOX-10,SBOX-9', targetVersion: '1.0', dryRun: true, confirm: false });
if (preview.json?.error) failures.push(`cut dry-run errored: ${preview.text.slice(0, 200)}`);
if (preview.json?.executed === true) failures.push('cut dry-run executed a write — guard broken');
if (![74].includes(preview.json?.beforeScore)) failures.push(`cut preview beforeScore ${preview.json?.beforeScore}, expected 74`);
if (preview.json?.afterScore !== 80) failures.push(`cut preview afterScore ${preview.json?.afterScore}, expected 80 (74 -> 80 dry-run)`);
else console.log(`[verify] cut preview ${preview.json.beforeScore} -> ${preview.json.afterScore} (dry-run, no write)`);
save('mcp-cut-preview-round41.json', { issueKey: 'SBOX-1', dryRun: true, response: preview.json });

// Refinement sub-task tool answers via DRY-RUN preview only — writes nothing.
const sub = await call('create-refinement-subtask', { issueKey: 'SBOX-1', dryRun: true });
if (sub.json?.error) failures.push(`subtask dry-run errored: ${sub.text.slice(0, 200)}`);
if (sub.json?.executed === true) failures.push('subtask dry-run executed a write — guard broken');
else console.log(`[verify] subtask dry-run OK: ${sub.text.slice(0, 300)}`);
save('mcp-subtask-preview-round41.json', { issueKey: 'SBOX-1', dryRun: true, response: sub.json });

await client.close();
if (failures.length > 0) {
  console.error('[verify] FAILED:');
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('[verify] PASSED');
