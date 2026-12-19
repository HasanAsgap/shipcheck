// Seed the SHIP demo project on a Jira Cloud site (docs/DEMO-SEED.md).
// Creates <KEY>-12 "Checkout revamp" (expected 86, Ready) and <KEY>-27
// "Billing migration" (expected 34, Not ready) — or, on a fresh project,
// whatever keys Jira assigns next (a new project numbers from 1, so the
// epics land as e.g. SBOX-1/SBOX-2; the expected SCORES are per-epic and
// do not depend on the numbers). Children, blocker link, test-evidence
// label and a Confluence decision page linked to the first epic.
//
// Needs env vars (never put the token in a file or chat):
//   JIRA_SITE        e.g. https://aldyfitry67.atlassian.net
//   JIRA_EMAIL       e.g. aldyfitry67@gmail.com
//   JIRA_API_TOKEN   Atlassian API token (id.atlassian.com -> Security -> API tokens)
//   SEED_PROJECT_KEY project key to seed (default SHIP). Use a CLEAN
//                    sandbox project (e.g. SBOX) for a fresh-site test —
//                    never point this at a project with live demo data
//                    you want to keep, it creates ~25 issues in it.
//
// Idempotent (fix round 14): epics/blocker are looked up by summary
// first and reused when they already exist, so a re-run after a
// mid-script failure only does the missing steps instead of creating
// duplicates. Proven live 4 Dec 2026: the first SBOX run created the
// project + 25 issues + the Confluence page and died only at the link
// step (wrong endpoint case — see linkBlockedBy); the re-run reused
// everything and created just the link.
//
// Usage:
//   node scripts/seed-demo.mjs --dry-run   # print the planned calls, send nothing
//   node scripts/seed-demo.mjs             # create everything, print a summary
//
// Pull-request signals are NOT created here: they need a Bitbucket/GitHub repo
// linked to Jira. Create the PRs by hand per DEMO-SEED.md (2 merged + 1 open
// unapproved on SHIP-12; 1 open unapproved on SHIP-27). Without them the
// scores read a few points higher (SHIP-12 ~94, SHIP-27 ~42) and the demo
// still works. This script is best-effort: every step logs what it did and
// prints the manual fallback for anything it could not do.

const DRY = process.argv.includes('--dry-run');
const SITE = (process.env.JIRA_SITE || '').replace(/\/$/, '');
const EMAIL = process.env.JIRA_EMAIL || '';
const TOKEN = process.env.JIRA_API_TOKEN || '';
// Fix round 14, P0-5: the project key is a parameter, not hardcoded.
// Default SHIP preserves the old behaviour; a clean sandbox (SBOX) is
// what a fresh-site test uses. Jira numbers issues per project from 1,
// so on a new project the epics are NOT -12/-27 — the summary prints the
// real keys.
const PROJECT_KEY = (process.env.SEED_PROJECT_KEY || 'SHIP').trim().toUpperCase();
// Due dates are RELATIVE to seed day, never fixed calendar dates: the
// scorer deducts -8 within 3 days of due and -15 once overdue, so the
// old fixed 2026-12-10 due date silently decayed the "86 Ready" epic
// to 71 for anyone seeding after that date (same calendar decay proven
// live on SBOX-1: 89 -> 81 -> 74). +30d / -20d keeps 86 / 34 true
// whenever a judge seeds.
const dueIn = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

if (!DRY && (!SITE || !EMAIL || !TOKEN)) {
  console.error('Missing env: set JIRA_SITE, JIRA_EMAIL, JIRA_API_TOKEN (or run --dry-run).');
  process.exit(1);
}

const auth = 'Basic ' + Buffer.from(`${EMAIL}:${TOKEN}`).toString('base64');
const headers = { 'Content-Type': 'application/json', Authorization: auth };
const created = [];

async function call(method, path, body) {
  const url = SITE + path;
  if (DRY) {
    console.log(`[dry-run] ${method} ${path}` + (body ? ` ${JSON.stringify(body)}` : ''));
    return { __dry: true };
  }
  const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-JSON body */ }
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`);
  }
  return json;
}

async function myself() {
  const me = await call('GET', '/rest/api/3/myself');
  return DRY ? 'dry-run-account' : me.accountId;
}

async function ensureProject(leadAccountId) {
  try {
    const projects = await call('GET', '/rest/api/3/project');
    if (!DRY && projects.some((p) => p.key === PROJECT_KEY)) {
      console.log(`Project ${PROJECT_KEY} already exists, reusing it.`);
      return;
    }
    await call('POST', '/rest/api/3/project', {
      key: PROJECT_KEY,
      name: `ShipCheck demo (${PROJECT_KEY})`,
      projectTypeKey: 'software',
      projectTemplateKey: 'com.pyxis.greenhopper.jira:gh-scrum-template',
      leadAccountId,
    });
    console.log(`Created project ${PROJECT_KEY}.`);
  } catch (e) {
    console.log(`Could not create/check project ${PROJECT_KEY}: ${e.message}`);
    console.log(`Fallback: create a project with key ${PROJECT_KEY} by hand in Jira, then re-run.`);
  }
}

async function createIssue(fields) {
  const issue = await call('POST', '/rest/api/3/issue', { fields });
  const key = DRY ? '(dry-run)' : issue.key;
  created.push(key);
  return key;
}

async function transitionTo(key, wantedName) {
  if (DRY) { console.log(`[dry-run] transition ${key} -> "${wantedName}"`); return; }
  try {
    const { transitions } = await call('GET', `/rest/api/3/issue/${key}/transitions`);
    const t = transitions.find((x) => x.to?.name === wantedName || x.name === wantedName);
    if (!t) { console.log(`No "${wantedName}" transition on ${key}, left as-is.`); return; }
    await call('POST', `/rest/api/3/issue/${key}/transitions`, { transition: { id: t.id } });
  } catch (e) {
    console.log(`Could not transition ${key}: ${e.message} (left as-is)`);
  }
}

async function createChildren(epicKey, specs) {
  const keys = [];
  for (const s of specs) {
    // Team-managed projects use `parent`; company-managed use Epic Link.
    // Try `parent` first, fall back to Epic Link custom field.
    let key = null;
    try {
      key = await createIssue({
        project: { key: PROJECT_KEY }, summary: s.summary, issuetype: { name: 'Story' },
        parent: { key: epicKey }, labels: s.labels || [],
      });
    } catch (e) {
      if (DRY) throw e;
      console.log(`parent link failed for "${s.summary}", retrying with Epic Link field: ${e.message}`);
      key = await createIssue({
        project: { key: PROJECT_KEY }, summary: s.summary, issuetype: { name: s.type || 'Story' },
        customfield_10014: epicKey, labels: s.labels || [],
      });
    }
    keys.push(key);
    if (s.done) await transitionTo(key, 'Done');
  }
  return keys;
}

async function refreshDueDate(key, days) {
  try {
    await call('PUT', `/rest/api/3/issue/${key}`, { fields: { duedate: dueIn(days) } });
    console.log(`Refreshed due date on reused ${key} to ${dueIn(days)}.`);
  } catch (e) {
    console.log(`Could not refresh due date on ${key}: ${e.message} (set it by hand)`);
  }
}

async function linkBlockedBy(blockedKey, blockerKey) {
  // Idempotent (Confluence-401 fix, 6 Dec 2026): a re-run must NOT create
  // a second identical "Blocks" link. The scorer deducts 15 points PER
  // open blocker link (src/scoring.js blockerEach, no dedupe in
  // fetchBlockers), so a duplicate would drop the blocked epic's score
  // (SBOX-12 37 -> 22) and corrupt the baseline. Check first, using the
  // same both-faces rule as src/links.js blockerLinkIssue().
  try {
    const issue = await call('GET', `/rest/api/3/issue/${blockedKey}?fields=issuelinks`);
    const links = DRY ? [] : (issue.fields?.issuelinks || []);
    const already = links.some((l) =>
      (l.type?.inward === 'is blocked by' && l.inwardIssue?.key === blockerKey) ||
      (l.type?.outward === 'blocks' && l.outwardIssue?.key === blockerKey));
    if (already) {
      console.log(`${blockedKey} is already blocked by ${blockerKey}, skipping duplicate link.`);
      return;
    }
  } catch (e) {
    console.log(`Could not check existing links on ${blockedKey}: ${e.message} (will create the link)`);
  }
  // NOTE: the endpoint is `issueLink` (capital L) — the lowercase
  // `issuelink` answers 404 ("No endpoint POST /rest/api/3/issuelink"),
  // proven by the first live SBOX run 4 Dec 2026 (run 47322928165: the
  // project + all 25 issues + the Confluence page were created, only
  // this link failed). Jira REST paths are case-sensitive here.
  await call('POST', '/rest/api/3/issueLink', {
    type: { name: 'Blocks' },
    inwardIssue: { key: blockedKey },
    outwardIssue: { key: blockerKey },
  });
  console.log(`${blockedKey} is blocked by ${blockerKey}.`);
}

// Find an existing issue by exact summary (idempotency: a re-run after a
// mid-script failure reuses what is already there instead of creating
// duplicates). JQL `summary ~` is a text search, so the exact match is
// checked in code. Returns the key or null. Never throws.
async function findIssueBySummary(summary, issuetypeName) {
  const jql = `project = ${PROJECT_KEY} AND issuetype = "${issuetypeName}" AND summary ~ "${summary.replace(/"/g, '')}"`;
  try {
    const r = await call('GET', `/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&fields=summary&maxResults=10`);
    if (DRY) return null;
    const hit = (r.issues || []).find((i) => (i.fields?.summary || '') === summary);
    return hit ? hit.key : null;
  } catch (e) {
    console.log(`Could not search for "${summary}": ${e.message} (will create it)`);
    return null;
  }
}

async function createDecisionPage() {
  try {
    const spaces = await call('GET', '/wiki/rest/api/space?limit=1');
    const spaceKey = DRY ? 'DEMO' : spaces.results?.[0]?.key;
    if (!spaceKey) { console.log('No Confluence space found, skipping decision page.'); return null; }
    // Idempotent (Confluence-401 fix, 6 Dec 2026): reuse an existing page
    // with the same title instead of creating a duplicate on re-run.
    if (!DRY) {
      try {
        const found = await call('GET', '/wiki/rest/api/content/search?cql=' +
          encodeURIComponent('type=page AND title="Decision: new checkout flow"'));
        const hit = found.results?.[0];
        if (hit) {
          const pageUrl = `${SITE}/wiki${hit._links?.webui || ''}`;
          console.log(`Reusing existing Confluence page "Decision: new checkout flow" (${pageUrl}).`);
          return pageUrl;
        }
      } catch (e) {
        console.log(`Could not search existing decision pages: ${e.message} (will create one)`);
      }
    }
    const page = await call('POST', '/wiki/rest/api/content', {
      type: 'page', title: 'Decision: new checkout flow', space: { key: spaceKey },
      body: { storage: { value: '<p>Decision: rebuild checkout as a single-page flow with the new payment form. Approved.</p>', representation: 'storage' } },
    });
    const base = DRY ? 'https://JIRA_SITE' : SITE;
    const pageUrl = DRY ? `${base}/wiki/spaces/${spaceKey}/pages/dry-run` : `${SITE}/wiki${page._links?.webui || ''}`;
    console.log(`Created Confluence page "Decision: new checkout flow" (${pageUrl}).`);
    return pageUrl;
  } catch (e) {
    console.log(`Could not create Confluence page: ${e.message} (SHIP-12 loses -10 without it; link one by hand)`);
    return null;
  }
}

async function linkPageToIssue(issueKey, pageUrl) {
  if (!pageUrl) return;
  try {
    await call('POST', `/rest/api/3/issue/${issueKey}/remotelink`, {
      object: { url: pageUrl, title: 'Decision: new checkout flow' },
    });
    console.log(`Linked decision page to ${issueKey}.`);
  } catch (e) {
    console.log(`Could not link page to ${issueKey}: ${e.message} (link it by hand: issue -> ... -> Link -> Confluence page)`);
  }
}

const SHIP12_CHILDREN = [
  { summary: 'New payment form', done: true },
  { summary: 'Add checkout regression tests', done: true, type: 'Task', labels: ['qa'] },
  { summary: 'Cart totals refresh', done: true },
  { summary: 'Guest checkout', done: true },
  { summary: 'Address validation', done: true },
  { summary: 'Promo codes', done: true },
  { summary: 'Order confirmation email', done: true },
  { summary: 'Mobile checkout layout', done: false },
  { summary: 'Payment error states', done: false },
  { summary: 'Checkout analytics events', done: false },
];

const SHIP27_CHILDREN = [
  { summary: 'Migrate invoices', done: true },
  { summary: 'Migrate subscriptions', done: true },
  { summary: 'Migrate tax rules', done: true },
  { summary: 'Migrate dunning flow', done: true },
  { summary: 'Migrate refunds', done: true },
  { summary: 'Migrate receipts', done: true },
  { summary: 'Dual-run billing', done: false },
  { summary: 'Cutover runbook', done: false },
  { summary: 'Rollback plan', done: false },
  { summary: 'Customer comms', done: false },
  { summary: 'Finance sign-off', done: false },
  { summary: 'Support macros', done: false },
];

async function main() {
  console.log(DRY ? 'DRY RUN — no requests sent.' : `Seeding ${SITE} ...`);
  const me = await myself();
  await ensureProject(me);

  // Idempotent: a re-run after a mid-script failure (e.g. the first live
  // SBOX run, which died at the link step) reuses the epics/blocker that
  // already exist instead of creating duplicates.
  let epic12 = await findIssueBySummary('Checkout revamp', 'Epic');
  if (epic12) {
    console.log(`Reusing existing epic ${epic12} ("Checkout revamp") — children already there, skipping.`);
    await refreshDueDate(epic12, 30);
  } else {
    epic12 = await createIssue({
      project: { key: PROJECT_KEY }, summary: 'Checkout revamp', issuetype: { name: 'Epic' }, duedate: dueIn(30),
    });
    await transitionTo(epic12, 'In Progress');
    await createChildren(epic12, SHIP12_CHILDREN);
  }

  // Idempotent (Confluence-401 fix, 6 Dec 2026): the decision page used
  // to be created only inside the `else` branch above, so a re-run that
  // reused the epic (e.g. SBOX-1 on the clean site, whose first run
  // failed at the Confluence step with 401) never touched Confluence at
  // all. Now the page is ensured on EVERY run: check the epic's remote
  // links first, and only create + link when no Confluence link exists.
  // createDecisionPage() itself reuses an existing same-title page, so
  // no duplicate pages or links are created on re-run.
  const existingLinks = await call('GET', `/rest/api/3/issue/${epic12}/remotelink`);
  const linkList = Array.isArray(existingLinks) ? existingLinks : [];
  const hasConfLink = linkList.some((l) => /atlassian\.net\/wiki/i.test(l.object?.url || ''));
  if (!hasConfLink) {
    const pageUrl = await createDecisionPage();
    await linkPageToIssue(epic12, pageUrl);
  } else {
    console.log(`Confluence decision page already linked to ${epic12}, skipping.`);
  }

  let epic27 = await findIssueBySummary('Billing migration', 'Epic');
  if (epic27) {
    console.log(`Reusing existing epic ${epic27} ("Billing migration") — children already there, skipping.`);
    await refreshDueDate(epic27, -20);
  } else {
    epic27 = await createIssue({
      project: { key: PROJECT_KEY }, summary: 'Billing migration', issuetype: { name: 'Epic' }, duedate: dueIn(-20),
    });
    await transitionTo(epic27, 'In Progress');
    await createChildren(epic27, SHIP27_CHILDREN);
  }
  let blocker = await findIssueBySummary('Payment provider sandbox down', 'Task');
  if (blocker) {
    console.log(`Reusing existing blocker ${blocker}.`);
  } else {
    blocker = await createIssue({
      project: { key: PROJECT_KEY }, summary: 'Payment provider sandbox down', issuetype: { name: 'Task' },
      priority: { name: 'Highest' },
    });
  }
  await linkBlockedBy(epic27, blocker);

  console.log('\nDone. Issues created: ' + created.join(', '));
  console.log(`Expected scores once PRs are linked by hand (DEMO-SEED.md §1-2): "${epic12}" (Checkout revamp) = 86 Ready, "${epic27}" (Billing migration) = 34 Not ready; blocker ${blocker} linked to ${epic27}.`);
  console.log('Without PRs the scores read a few points higher; the demo still works.');
}

main().catch((e) => { console.error('Seed failed: ' + e.message); process.exit(1); });
