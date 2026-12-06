// Post-deploy MCP verification for video v9 (v8.2.0, main b3dd994) — fresh
// live probe for the v9 footage. Same assertions as the round-27 verifier,
// writes round31-named evidence files (never overwrites committed evidence).
//
// Usage:
//   DEPLOY_RUN=47542228372 VERSION=v8.2.0 node mcp-verify-round31.mjs
//
// Reuses the saved access token from .mcp-tokens.json (chmod 600).
// Exits 1 if any tool errors or any assertion fails.
import { readFileSync, writeFileSync } from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const MCP_URL = 'https://mcp.atlassian.com/forge/cc9d2c11-d724-4221-b7a9-6d7ff4a09686';
const TOKEN_FILE = new URL('./.mcp-tokens.json', import.meta.url).pathname;
const DEPLOY_RUN = process.env.DEPLOY_RUN || 'TBD';
const VERSION = process.env.VERSION || 'v8.2.0';

const saved = JSON.parse(readFileSync(TOKEN_FILE, 'utf8'));
if (!saved.access_token) throw new Error('No access_token in .mcp-tokens.json — refresh via refresh-token.mjs first.');

const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
  requestInit: { headers: { Authorization: `Bearer ${saved.access_token}` } },
});
const client = new Client({ name: 'shipcheck-verify-round31', version: '0.1.0' }, { capabilities: {} });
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

const expectedTools = ['get-readiness', 'list-blockers', 'list-missing-context', 'simulate-what-if', 'get-release-readiness', 'request-reviewer-approval'];
for (const t of expectedTools) {
  if (!tools.tools.some((x) => x.name === t)) failures.push(`MCP tool missing from live list: ${t}`);
}

const save = (name, data) => {
  const file = new URL(`../docs/evidence/${name}`, import.meta.url).pathname;
  writeFileSync(file, JSON.stringify({ run_at: new Date().toISOString(), deploy_run: DEPLOY_RUN, version: VERSION, ...data }, null, 2));
  console.log(`[verify] saved to docs/evidence/${name}`);
};

save('mcp-tools-round31.json', { tools: tools.tools.map((t) => ({ name: t.name, description: t.description || '' })) });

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
save('mcp-live-output-SHIP-1-round31.json', { issueKey: 'SHIP-1', response: ship1.json });

const blockers = await call('list-blockers', { issueKey: 'SHIP-1' });
save('mcp-list-blockers-SHIP-1-round31.json', { issueKey: 'SHIP-1', response: blockers.json });

const whatif = await call('simulate-what-if', { issueKey: 'SHIP-1', resolveBlockers: 'SHIP-5' });
const wScore = whatif.json?.after?.score ?? null;
if (wScore !== 64) failures.push(`what-if SHIP-5 scores ${wScore}, expected 64`);
save('mcp-whatif-SHIP-5-round31.json', { issueKey: 'SHIP-1', assumption: { resolveBlockers: 'SHIP-5' }, response: whatif.json });

const sbox1 = await call('get-readiness', { issueKey: 'SBOX-1' });
if (scoreOf(sbox1.json) !== 89) failures.push(`SBOX-1 scores ${scoreOf(sbox1.json)}, expected 89`);
save('mcp-live-output-SBOX-1-round31.json', { issueKey: 'SBOX-1', response: sbox1.json });

const sbox12 = await call('get-readiness', { issueKey: 'SBOX-12' });
if (scoreOf(sbox12.json) !== 37) failures.push(`SBOX-12 scores ${scoreOf(sbox12.json)}, expected 37`);
save('mcp-live-output-SBOX-12-round31.json', { issueKey: 'SBOX-12', response: sbox12.json });

// The write-back guard, live: Reviewer is OFF for SHIP, so the request
// must be REFUSED with the clear "enable it" error — and must post no
// comment and store no request.
const guard = await call('request-reviewer-approval', { issueKey: 'SHIP-1' });
if (!guard.json?.error || !/not enabled/.test(guard.json.error)) {
  failures.push(`request guard on SHIP-1 did not refuse as expected: ${guard.text.slice(0, 200)}`);
} else {
  console.log('[verify] request guard OK: refused with the "not enabled" error, no comment posted');
}

await client.close();
if (failures.length > 0) {
  console.error('[verify] FAILED:');
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('[verify] PASSED');
