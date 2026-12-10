// Post-deploy MCP verification round 40 — v9.3.1, deploy run 48591970257.
// Baselines VERIFIED LIVE by a read-only baseline probe minutes before
// this run (11 Dec 2026 ~00:55 WIB): SHIP-1 41 (PR #120 linked — 2 PRs
// read live from the GitHub API, 1 open unapproved, -8; finding
// pull-requests present), what-if SHIP-5 41 -> 56 (delta +15, the same
// +15 as 49 -> 64 on the pre-PR baseline), SBOX-1 74, SBOX-12 37.
// The deployed app is v9.3.1 (HEAD 1700112) — the ronde-20 fix (no-arg
// --request returns already-pending before the shortlist pick) is in
// main (508bb32) but NOT deployed yet, so the no-arg call below still
// refuses 'No one to ask' live; that refusal documents the PRE-FIX
// state, and the fix itself is verified by a later round after deploy.
// Post-deploy MCP verification round 39 — NEW VERSION (main HEAD + deploy run
// come from env vars; see usage). Read-only probe of the freshly deployed
// app, modeled on round 38, plus the ronde-19 features live:
//  - configurable weights: get-readiness records the weights/bands/source/
//    customized metadata the tool returns (the WRITE proof — change a weight
//    in settings, re-score — is a browser step, NOT probed here; this token
//    is read-only and the MCP surface has no config-write tool).
//  - SEV-1 hard gate (sevHardGate config, default off): asserted OFF by
//    default — no sev-incident-block gate in the default response. Firing
//    the gate live needs a colliding SEV incident + a config write, so it
//    is proven by unit tests + the settings-UI shot, not here.
//  - approval display name: the request call on SBOX-1 returns the existing
//    pending request (idempotent — already-pending since 7 Dec, commentId
//    10075) and the response must carry the reviewer's DISPLAY name, never
//    the raw accountId. If no request is pending, the call creates one (the
//    tool working as designed) — the script records which case happened.
// Baselines unchanged: SHIP-1 49, what-if 49 -> 64, SBOX-1 74, SBOX-12 37.
// SBOX-1 was 81 in round 36 (due-soon -8 within 3 days of the 2026-12-10
// due date) and 81-or-89 in round 38. The due date is now PAST: the
// due-soon -8 dropped off and the due-overdue -15 fired instead, so
// SBOX-1 reads 74 = 81 + 8 - 15 (verified live by the coordinator before
// this round: findings due-overdue, open-children, assignee-overload).
// SHIP-1 49 and SBOX-12 37 are unchanged from round 38.
// The Confluence publish is panel-only (not an MCP tool); live Publish proof
// is a browser step, NOT probed here.
// No live cut, no restore, no writes of any kind in this round — except the
// request-reviewer-approval call on SBOX-1 described above (read of existing
// pending state; creates a request only if none is pending).
//
// Usage (token file is NEVER committed — copy the fresh .mcp-tokens.json
// from the goal-dir mcp-client, chmod 600, run, delete it right after):
//   DEPLOY_RUN=<run> VERSION=<vX.Y.Z> node mcp-verify-round40.mjs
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
const client = new Client({ name: 'shipcheck-verify-round40', version: '0.1.0' }, { capabilities: {} });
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

save('mcp-tools-round40.json', { tools: tools.tools.map((t) => ({ name: t.name, description: t.description || '' })) });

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
const blastRadius = ship1.json?.blastRadius;
if (!blastRadius || !Array.isArray(blastRadius.rows)) {
  failures.push(`get-readiness blastRadius missing: ${JSON.stringify(blastRadius)?.slice(0, 300)}`);
} else {
  console.log(`[verify] blastRadius: ${blastRadius.rows.length} rows, totals=${JSON.stringify(blastRadius.totals || {})}`);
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
save('mcp-live-output-SHIP-1-round40.json', { issueKey: 'SHIP-1', response: ship1.json });

const blockers = await call('list-blockers', { issueKey: 'SHIP-1' });
if (blockers.json?.error) failures.push(`list-blockers errored: ${blockers.text.slice(0, 200)}`);
if (!Array.isArray(blockers.json?.incidents) && typeof blockers.json?.openIncidentCount !== 'number') {
  failures.push(`list-blockers carries no incidents/openIncidentCount: ${Object.keys(blockers.json || {}).join(',')}`);
} else {
  console.log(`[verify] list-blockers incidents: ${JSON.stringify(blockers.json?.incidents)?.slice(0, 200)} openIncidentCount=${blockers.json?.openIncidentCount}`);
}
save('mcp-list-blockers-SHIP-1-round40.json', { issueKey: 'SHIP-1', response: blockers.json });

const missing = await call('list-missing-context', { issueKey: 'SHIP-1' });
if (missing.json?.error) failures.push(`list-missing-context errored: ${missing.text.slice(0, 200)}`);
save('mcp-list-missing-context-SHIP-1-round40.json', { issueKey: 'SHIP-1', response: missing.json });

const whatif = await call('simulate-what-if', { issueKey: 'SHIP-1', resolveBlockers: 'SHIP-5' });
const wScore = whatif.json?.after?.score ?? null;
const wBefore = whatif.json?.before?.score ?? null;
if (wBefore !== 41) failures.push(`what-if SHIP-5 before-score is ${wBefore}, expected 41 (live SHIP-1 with PR #120 linked)`);
if (wScore !== 56) failures.push(`what-if SHIP-5 scores ${wScore}, expected 56 (41 + 15 — the same +15 as 49 -> 64 on the pre-PR baseline)`);
save('mcp-whatif-SHIP-5-round40.json', { issueKey: 'SHIP-1', assumption: { resolveBlockers: 'SHIP-5' }, response: whatif.json });

const release = await call('get-release-readiness', { projectKey: 'SBOX' });
if (release.json?.error) failures.push(`get-release-readiness errored: ${release.text.slice(0, 200)}`);
save('mcp-release-readiness-SBOX-round40.json', { projectKey: 'SBOX', response: release.json });

const sbox1 = await call('get-readiness', { issueKey: 'SBOX-1' });
if (scoreOf(sbox1.json) !== 74) failures.push(`SBOX-1 scores ${scoreOf(sbox1.json)}, expected 74 (due date past: due-soon -8 dropped, due-overdue -15 fired — see header)`);
else console.log(`[verify] SBOX-1 scores 74 (due-overdue -15, due-soon dropped)`);
save('mcp-live-output-SBOX-1-round40.json', { issueKey: 'SBOX-1', response: sbox1.json });

const sbox12 = await call('get-readiness', { issueKey: 'SBOX-12' });
if (scoreOf(sbox12.json) !== 37) failures.push(`SBOX-12 scores ${scoreOf(sbox12.json)}, expected 37`);
save('mcp-live-output-SBOX-12-round40.json', { issueKey: 'SBOX-12', response: sbox12.json });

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
// (a) No reviewer given: on this single-user site the "Who to ask"
//     shortlist is empty (reviewerSuggestions null since round 38;
//     only Hasan Asgap holds open work), so the tool must refuse with
//     the documented "No one to ask" guard error (guard #3 in
//     src/actions.js) — never a guess. That refusal is the CORRECT
//     outcome here, not a failure: the deployed app is v9.3.1 (pre-fix).
//     The ronde-20 fix (pending-check BEFORE the pick — no-arg returns
//     the existing pending request) is in main (508bb32) but NOT
//     deployed yet; a later round verifies it live after deploy.
// (b) Explicit reviewer (Test User 1, 712020:8a552c05-abc6-4c48-b74f-
//     2f11fc1a7273 — the same call the Inspector beat7 and the agent
//     session make): returns the EXISTING pending request
//     (already-pending since 7 Dec, commentId 10075). The response must
//     carry the reviewer's DISPLAY name — never the raw accountId.
//     Status must be 'already-pending': a 'requested' here would mean
//     the 7 Dec record is gone and a duplicate comment was posted.
const REVIEWER_TEST_USER_1 = '712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273';
const noArg = await call('request-reviewer-approval', { issueKey: 'SBOX-1' });
if (!noArg.json?.error || !/No one to ask/.test(noArg.json.error)) {
  failures.push(`no-arg request on SBOX-1 did not refuse with "No one to ask": ${noArg.text.slice(0, 200)}`);
} else {
  console.log('[verify] no-arg request guard OK: refused "No one to ask", no comment posted');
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
save('mcp-request-SBOX-1-round40.json', { issueKey: 'SBOX-1', reviewerAccountId: REVIEWER_TEST_USER_1, response: req.json });

// Cut tool answers via DRY-RUN preview only — writes nothing.
const preview = await call('cut-open-children-to-version', { issueKey: 'SBOX-1', childKeys: 'SBOX-11,SBOX-10,SBOX-9', targetVersion: '1.0', dryRun: true, confirm: false });
if (preview.json?.error) failures.push(`cut dry-run errored: ${preview.text.slice(0, 200)}`);
if (preview.json?.executed === true) failures.push('cut dry-run executed a write — guard broken');
if (![74].includes(preview.json?.beforeScore)) failures.push(`cut preview beforeScore ${preview.json?.beforeScore}, expected 74`);
if (typeof preview.json?.afterScore !== 'number' || preview.json.afterScore <= preview.json.beforeScore) failures.push(`cut preview afterScore ${preview.json?.afterScore} does not improve on beforeScore ${preview.json?.beforeScore}`);
else console.log(`[verify] cut preview ${preview.json.beforeScore} -> ${preview.json.afterScore} (dry-run, no write)`);
save('mcp-cut-preview-round40.json', { issueKey: 'SBOX-1', dryRun: true, response: preview.json });

// Refinement sub-task tool answers via DRY-RUN preview only — writes nothing.
const sub = await call('create-refinement-subtask', { issueKey: 'SBOX-1', dryRun: true });
if (sub.json?.error) failures.push(`subtask dry-run errored: ${sub.text.slice(0, 200)}`);
if (sub.json?.executed === true) failures.push('subtask dry-run executed a write — guard broken');
else console.log(`[verify] subtask dry-run OK: ${sub.text.slice(0, 300)}`);
save('mcp-subtask-preview-round40.json', { issueKey: 'SBOX-1', dryRun: true, response: sub.json });

await client.close();
if (failures.length > 0) {
  console.error('[verify] FAILED:');
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('[verify] PASSED');
