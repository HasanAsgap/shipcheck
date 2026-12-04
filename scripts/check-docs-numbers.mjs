// Guard against stale numbers in the user-facing docs (fix round 14, P0-1).
// The round-13 failure mode was real: DEVPOST-FINAL.md + README.md kept
// saying "136/136, v5.2.0, HEAD 7136ffdd, run 47244663357" after v5.3.0
// (142/142, HEAD 176a10ad, run 47316018461) was already live. A judge who
// reads the docs first sees numbers the repo contradicts — a credibility
// cut on the Tech criterion, which is the tie-break.
//
// What this checks (README.md + docs/DEVPOST-FINAL.md only — JUDGES.md is
// an explicit history log and may keep old numbers):
//   1. `npm test` passes and its total T appears as "T/T" in both docs.
//   2. The DEPLOYED state matches: the latest SUCCESSFUL deploy.yml run
//      (GitHub API) supplies both the run id AND the head SHA it deployed.
//      Both must appear in both docs. The docs describe the DEPLOYED app,
//      not the latest main commit — a merge that does not deploy does not
//      change what is live, so the docs stay correct across merges and
//      only go stale after a new deploy (which is when the post-deploy
//      docs PR updates them, moving the superseded values into
//      PREVIOUS_* below).
//   3. None of the just-superseded values appear anywhere in either doc:
//      previous test counts, previous deployed version, previous HEAD,
//      previous deploy run. (Update PREVIOUS_* below in the docs PR that
//      bumps the numbers — the list is the tripwire, not a museum.)
//
// Usage: node scripts/check-docs-numbers.mjs
// Needs: node, npm test to pass, `gh` authenticated (CI: GITHUB_TOKEN;
// locally: the user's gh auth). Exits 1 with a concrete list on failure.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const REPO = 'HasanAsgap/shipcheck';
const APP_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DOCS = ['README.md', 'docs/DEVPOST-FINAL.md'];

// Just-superseded values (round 13). When a later round bumps the numbers,
// move the values this round replaced into these lists in the same PR.
const PREVIOUS_TEST_COUNTS = [136, 142];
const PREVIOUS_DEPLOY = { version: 'v5.2.0', head: '7136ffdd', run: '47244663357' };

const failures = [];
const notes = [];

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: 'utf8', cwd: APP_ROOT, ...opts }).trim();
}

// `gh api` to api.github.com is sometimes slow from this VM (a plain call
// has hit "context deadline exceeded" while the same query succeeded
// seconds later). Retry transient failures instead of failing the check
// on a slow network — a genuinely missing resource fails 3x and still
// reports as a failure.
function runGhWithRetry(args, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      return run('gh', args);
    } catch (e) {
      lastError = e;
      if (i < attempts - 1) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5000);
    }
  }
  throw lastError;
}

function check(cond, message) {
  if (!cond) failures.push(message);
}

// 1. Tests: total + all passing.
let testTotal;
try {
  const out = run('npm', ['test'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const m = out.match(/ℹ tests (\d+)\nℹ suites \d+\nℹ pass (\d+)\nℹ fail (\d+)/);
  if (!m) throw new Error('could not parse `npm test` summary');
  testTotal = Number(m[1]);
  const passed = Number(m[2]);
  const failed = Number(m[3]);
  check(passed === testTotal && failed === 0, `npm test: ${passed}/${testTotal} passed, ${failed} failed — tests must be green before the docs can be checked`);
  notes.push(`tests: ${passed}/${testTotal} passing`);
} catch (e) {
  failures.push(`could not run \`npm test\`: ${String(e.message).slice(0, 200)}`);
}

// 2+3. Latest SUCCESSFUL deploy.yml run: its id AND the head SHA it
// deployed (that SHA is the deployed code — the "deploy package HEAD"
// the docs must state). One API call, retried on slow networks.
let head;
let deployRun;
try {
  const runJson = runGhWithRetry([
    'api', `repos/${REPO}/actions/workflows/deploy.yml/runs?per_page=5`,
    '--jq', '.workflow_runs[] | select(.conclusion=="success") | {id, head_sha} | @json',
  ]);
  const first = runJson.split('\n').find(Boolean);
  if (!first) throw new Error('no successful deploy run found');
  const run = JSON.parse(first);
  deployRun = String(run.id);
  head = String(run.head_sha || '').slice(0, 7);
  if (!/^\d+$/.test(deployRun)) throw new Error('no successful deploy run found');
  if (!/^[0-9a-f]{7}$/.test(head)) throw new Error(`unexpected head sha: ${run.head_sha}`);
  notes.push(`latest successful deploy run: ${deployRun} (HEAD ${head})`);
} catch (e) {
  failures.push(`could not read the latest deploy run via gh api: ${String(e.message).slice(0, 200)}`);
}

// 4. Docs vs the live numbers + the superseded-values denylist.
for (const rel of DOCS) {
  const text = readFileSync(join(APP_ROOT, rel), 'utf8');
  if (testTotal !== undefined) {
    check(text.includes(`${testTotal}/${testTotal}`), `${rel}: no "${testTotal}/${testTotal}" — the test count in this doc is stale or missing`);
    for (const old of PREVIOUS_TEST_COUNTS) {
      check(!text.includes(`${old}/${old}`), `${rel}: still says "${old}/${old}" — superseded by ${testTotal}/${testTotal}`);
    }
  }
  if (head) {
    check(text.includes(head), `${rel}: no deployed HEAD ${head} — the HEAD in this doc is stale or missing`);
  }
  if (deployRun) {
    check(text.includes(deployRun), `${rel}: no deploy run ${deployRun} — the deploy run in this doc is stale or missing`);
  }
  check(!text.includes(PREVIOUS_DEPLOY.version), `${rel}: still says deployed ${PREVIOUS_DEPLOY.version} — superseded`);
  check(!text.includes(PREVIOUS_DEPLOY.head), `${rel}: still says HEAD ${PREVIOUS_DEPLOY.head} — superseded by ${head || 'current main'}`);
  check(!text.includes(PREVIOUS_DEPLOY.run), `${rel}: still says deploy run ${PREVIOUS_DEPLOY.run} — superseded by ${deployRun || 'latest successful run'}`);
}

for (const n of notes) console.log(`  ${n}`);
if (failures.length > 0) {
  console.error(`\nDOCS-NUMBERS CHECK FAILED (${failures.length}):`);
  for (const f of failures) console.error(`  - ${f}`);
  console.error('\nFix the docs (README.md, docs/DEVPOST-FINAL.md) to the live numbers, then re-run.');
  process.exit(1);
}
console.log('DOCS-NUMBERS CHECK PASSED: user-facing docs match the live numbers.');
