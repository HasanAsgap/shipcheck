// Post-deploy MCP verification for fix round 22 (v7.4.0) — the write-back
// tool `request-reviewer-approval` + structured findings in get-readiness.
//
// Usage:
//   node mcp-verify-round22.mjs                     # 6 tools on SHIP-1 (post-deploy)
//   node mcp-verify-round22.mjs --baselines-only    # SHIP-1 49, what-if 49->64, SBOX-1 89, SBOX-12 37
//   node mcp-verify-round22.mjs --request DEMO-99    # LIVE happy path: request approval on DEMO-99
//                                                    # (needs Reviewer Mode enabled for SBOX first,
//                                                    # via the settings page — the tool refuses with
//                                                    # a clear error while it is off; DEMO-99 must be
//                                                    # UNASSIGNED — see the --request block)
//
// Env: DEPLOY_RUN + VERSION fill the evidence JSONs (set after deploy).
// Reuses the saved access token from .mcp-tokens.json (chmod 600).
// Exits 1 if any tool errors or any assertion fails.
//
// Honest scope: the standard mode asserts the DISABLED guard live on
// SHIP-1 (Reviewer is off there by default — the tool must refuse with
// the "enable it" error and post NO comment). The happy path posts a REAL
// comment on the epic, so it only runs in --request mode, on a demo epic
// (SBOX-1), after a human enables Reviewer for that project.
import { readFileSync, writeFileSync } from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const MCP_URL = 'https://mcp.atlassian.com/forge/cc9d2c11-d724-4221-b7a9-6d7ff4a09686';
const TOKEN_FILE = new URL('./.mcp-tokens.json', import.meta.url).pathname;
const DEPLOY_RUN = process.env.DEPLOY_RUN || 'TBD';
const VERSION = process.env.VERSION || 'v7.4.0';
const MODE = process.argv[2] || '';
const REQUEST_KEY = process.argv[3] || '';

const saved = JSON.parse(readFileSync(TOKEN_FILE, 'utf8'));
if (!saved.access_token) throw new Error('No access_token in .mcp-tokens.json — refresh via refresh-token.mjs first.');

const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
  requestInit: { headers: { Authorization: `Bearer ${saved.access_token}` } },
});
const client = new Client({ name: 'shipcheck-verify-round22', version: '0.1.0' }, { capabilities: {} });
await client.connect(transport);
const tools = await client.listTools();
console.log('[verify] tools:', tools.tools.map((t) => t.name).join(', '));

const failures = [];
const call = async (name, args) => {
  const res = await client.callTool({ name, arguments: args });
  const text = res.content?.[0]?.text || '';
  console.log(`[verify] ${name} ${JSON.stringify(args)} ->`, text.slice(0, 300));
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { res, text, json };
};
const scoreOf = (json) => json?.readiness?.score ?? json?.score ?? null;

if (!tools.tools.some((t) => t.name === 'request-reviewer-approval')) {
  failures.push('request-reviewer-approval is not listed by the MCP server — is v7.4.0 deployed?');
}

if (MODE === '--baselines-only') {
  const ship1 = await call('get-readiness', { issueKey: 'SHIP-1' });
  if (scoreOf(ship1.json) !== 49) failures.push(`SHIP-1 scores ${scoreOf(ship1.json)}, expected 49`);
  const whatif = await call('simulate-what-if', { issueKey: 'SHIP-1', resolveBlockers: 'SHIP-5' });
  const wScore = whatif.json?.after?.score ?? null;
  if (wScore !== 64) failures.push(`what-if SHIP-5 scores ${wScore}, expected 64`);
  const sbox1 = await call('get-readiness', { issueKey: 'SBOX-1' });
  if (scoreOf(sbox1.json) !== 89) failures.push(`SBOX-1 scores ${scoreOf(sbox1.json)}, expected 89`);
  const sbox12 = await call('get-readiness', { issueKey: 'SBOX-12' });
  if (scoreOf(sbox12.json) !== 37) failures.push(`SBOX-12 scores ${scoreOf(sbox12.json)}, expected 37`);
} else if (MODE === '--request') {
  // LIVE happy path (Reviewer must be enabled for the key's project first,
  // via the settings page — otherwise the tool refuses with the "not
  // enabled" error, which the standard mode already asserts).
  // The key is REQUIRED: use an UNASSIGNED epic (e.g. the disposable
  // DEMO-99 — SHIP-1 is unassigned too). On the single-user demo site the
  // only candidate reviewer is the caller themself, so the request is a
  // self-request (flagged as such in the response); an epic ASSIGNED to
  // that same person correctly refuses (the assignee can never approve
  // their own release). The reviewer id is read live from get-readiness
  // people[] — never hardcoded.
  const key = REQUEST_KEY;
  if (!key) {
    failures.push('usage: node mcp-verify-round22.mjs --request <EPIC-KEY> (e.g. DEMO-99, unassigned)');
  } else {
    const readiness = await call('get-readiness', { issueKey: key });
    const reviewerId = (readiness.json?.people || []).find((p) => p.accountId)?.accountId || null;
    if (!reviewerId) {
      failures.push(`no candidate reviewer found in get-readiness people[] for ${key}`);
    } else {
      const r = await call('request-reviewer-approval', {
        issueKey: key,
        reviewerAccountId: reviewerId,
        reason: 'Round-22 live verification — release needs a second pair of eyes.',
      });
      if (r.json?.error) {
        failures.push(`request-reviewer-approval errored: ${r.json.error}`);
      } else {
        if (r.json?.status !== 'requested' && r.json?.status !== 'already-pending') {
          failures.push(`request status ${r.json?.status}, expected requested/already-pending`);
        }
        if (!r.json?.commentId) failures.push('request has no commentId — no comment was posted');
        if (r.json?.requestedReviewer?.accountId !== reviewerId) failures.push('request names a different reviewer than asked');
        console.log(`[verify] REQUEST: ${key} -> ${r.json?.status} reviewer ${r.json?.requestedReviewer?.name} comment ${r.json?.commentId} selfRequest=${r.json?.selfRequest}`);
        writeFileSync(new URL('../docs/evidence/mcp-request-live-round22.json', import.meta.url).pathname, JSON.stringify({
          run_at: new Date().toISOString(), issueKey: key, deploy_run: DEPLOY_RUN, version: VERSION,
          response: r.json,
        }, null, 2));
        console.log('[verify] saved to docs/evidence/mcp-request-live-round22.json');
      }
    }
  }
} else {
  // Standard post-deploy 6/6 verify (same shape as round 20, + the new tool).
  const calls = {};
  const parsed = {};
  for (const name of ['get-readiness', 'list-blockers', 'list-missing-context']) {
    const r = await call(name, { issueKey: 'SHIP-1' });
    calls[name] = r.res;
    parsed[name] = r.json;
  }
  const ship1Score = scoreOf(parsed['get-readiness']);
  if (ship1Score !== 49) failures.push(`SHIP-1 scores ${ship1Score}, expected 49`);
  // Structured findings (§8 #6): get-readiness now carries machine-readable
  // findings alongside topFindings — same findings, with id/severity/title.
  const findings = parsed['get-readiness']?.findings;
  if (!Array.isArray(findings) || findings.length === 0) {
    failures.push('get-readiness carries no structured findings array');
  } else if (!findings.every((f) => f.id && f.severity && f.title)) {
    failures.push(`structured findings lack id/severity/title: ${JSON.stringify(findings).slice(0, 200)}`);
  } else {
    console.log(`[verify] structured findings: ${findings.length} entries, first id=${findings[0].id}`);
  }
  const whatif = await call('simulate-what-if', { issueKey: 'SHIP-1', resolveBlockers: 'SHIP-5' });
  calls['simulate-what-if'] = whatif.res;
  const wScore = whatif.json?.after?.score ?? null;
  if (wScore !== 64) failures.push(`what-if SHIP-5 scores ${wScore}, expected 64`);
  const rollup = await call('get-release-readiness', { projectKey: 'SHIP' });
  calls['get-release-readiness'] = rollup.res;
  // The write-back guard, live: Reviewer is OFF for SHIP by default, so
  // the request must be REFUSED with the clear "enable it" error — and
  // must post no comment and store no request. A success here would mean
  // the guard is broken (or Reviewer was enabled — then re-run --request).
  const guard = await call('request-reviewer-approval', { issueKey: 'SHIP-1' });
  calls['request-reviewer-approval'] = guard.res;
  if (!guard.json?.error || !/not enabled/.test(guard.json.error)) {
    failures.push(`request guard on SHIP-1 did not refuse as expected: ${guard.text.slice(0, 200)}`);
  } else {
    console.log('[verify] request guard OK: refused with the "not enabled" error, no comment posted');
  }
  writeFileSync(new URL('../docs/evidence/mcp-live-output-SHIP-1-round22.json', import.meta.url).pathname, JSON.stringify({
    run_at: new Date().toISOString(), issueKey: 'SHIP-1', deploy_run: DEPLOY_RUN, version: VERSION,
    calls: {
      'get-readiness': calls['get-readiness'],
      'list-blockers': calls['list-blockers'],
      'list-missing-context': calls['list-missing-context'],
      'get-release-readiness': calls['get-release-readiness'],
      'request-reviewer-approval': calls['request-reviewer-approval'],
    },
  }, null, 2));
  writeFileSync(new URL('../docs/evidence/mcp-whatif-SHIP-5-round22.json', import.meta.url).pathname, JSON.stringify({
    run_at: new Date().toISOString(), issueKey: 'SHIP-1', assumption: { resolveBlockers: 'SHIP-5' },
    deploy_run: DEPLOY_RUN, version: VERSION, response: calls['simulate-what-if'],
  }, null, 2));
  console.log('[verify] saved to docs/evidence/mcp-live-output-SHIP-1-round22.json');
  console.log('[verify] saved to docs/evidence/mcp-whatif-SHIP-5-round22.json');
}

await client.close();
if (failures.length > 0) {
  console.error('[verify] FAILED:');
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('[verify] PASSED');
