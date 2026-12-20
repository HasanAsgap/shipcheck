# ShipCheck — Judge instructions (Codegeist 2026)

Read this first. Everything below is checkable in ~10 minutes on the demo
site, or on a clean site of your own. No demo account, no paid plan needed
for the panel or MCP. Fastest check, no install: the playground at
https://hasanasgap.github.io/shipcheck/playground/ runs the exact scoring
engine (SHIP-1 defaults 41 → 56).

## 1. What to install

- **Install link (Jira):** see docs/DEVPOST-FINAL.md Field 11 (the full
  link with signature lives there — do not guess it).
- **Deployed build:** deploy package HEAD 508bb32,
  deploy run 48611248010 (11 Dec 2026, `forge lint` clean, deployed
  v9.3.1) —
  https://github.com/HasanAsgap/shipcheck/actions/runs/48611248010 — unit
  tests 484/484 on the deployed build, 490/490 on current main (six
  post-deploy tests added, not yet deployed). Fresh MCP verify PASSED
  16 Dec 2026 against the deployed build: 8/8 tools, SHIP-1 41, what-if
  41 → 56 (evidence `docs/evidence/*round41.json`, commit dbf0de8).
  Historical note (round 21): the deploy package was verified 132 entries, 120/120 files byte-identical to the tree at main c38562d1
  (0 mismatch, `testzip` clean, no nested zip — the only tree blob not in the zip is the zip file itself).
- **App ID:** cc9d2c11-d724-4221-b7a9-6d7ff4a09686 — the only app id in this
  repo. It is the id in manifest.yml (`app.id`), in the installation link
  path (Field 11), and in the MCP endpoint
  (https://mcp.atlassian.com/forge/cc9d2c11-d724-4221-b7a9-6d7ff4a09686).
  `forge deploy` deploys the id from manifest.yml, so the deployed app,
  the install link, and the MCP server are the same app.
- **Repo:** https://github.com/HasanAsgap/shipcheck (public, MIT)
- Scopes include `storage:app` (score history + project settings in Forge
  KVS). An org admin approves the scopes once after install/upgrade
  (Administration → Connected apps → ShipCheck). Without it the app still
  scores on defaults but records no history and cannot save project
  settings — and says so.
- External MCP exposure is OFF by default. A site admin enables it once
  per installation: Atlassian Administration → Site settings → Connected
  apps → ShipCheck → "Expose tools to MCP-compatible apps" (one toggle per
  connection: Jira + Confluence). Without it an external MCP client cannot
  connect.

## 2. Expected numbers — live demo site (aldyfitry67.atlassian.net)

The demo site already has a live SHIP project. Open SHIP-1 ("Payment
provider sandbox migration"):

- **Score 41, band Not ready** (live baseline re-verified 16 Dec 2026;
  panel 41 = MCP 41, identical gate). The 4 Dec reading was 49
  (blocker 15 + open children 13 + due overdue 15 + no test evidence 8
  = 51 → 49); linking an open unapproved PR (−8) moved the same epic to
  41. Rounds below that still say 49 → 64 are dated history at that
  earlier baseline.
- **Hard gate:** 1 critical blocker open — SHIP-5 "Payment provider
  sandbox down" (Highest). The gate forces Not ready whatever the score.
- **Findings (5, evidence round 41):** 1 open blocker (SHIP-5); Due date
  passed (2026-11-20); 2 of 3 child issues still open; 1 unapproved PR
  (read live from the GitHub API, −8 — this is what moved 49 → 41);
  No test evidence linked.
- **Counts:** children 3, openChildren 2, openBlockers 1,
  openPullRequests 1, prsFromRemoteLinks 0, prsUnknown false, linkedPages 3.
- **TrendPanel:** 39 → 49, "improving" — the score rose when the Confluence
  decision page ("Decision: SHIP-1 ships only after the sandbox migration
  lands") was linked on 3 Dec 2026.
- **What-if:** checking "Resolve blocker SHIP-5" shows 41 Not ready → 56
  At risk (+15), "Hard gate clears" — re-verified live 16 Dec 2026
  (panel and MCP `simulate-what-if` agree). At the earlier 49 baseline
  the same simulation read 49 → 64 (3–4 Dec 2026).
- **Deep links:** clicking SHIP-5 in the NO-GO banner, in the finding row,
  or "Open evidence" navigates the same Jira tab to /browse/SHIP-5
  (verified live 3/3).
- **Dependency graph:** SVG in the panel (SHIP-5 red on top, SHIP-1
  center, SHIP-4/3/2 below); clicking a node navigates to that issue.
- **Project scoring settings:** "Project scoring settings — SHIP" card on
  the Release Dashboard (jira:projectPage): 6 weights + 2 bands, validated
  + clamped.

## 3. Clean-site install test (no demo data)

1. Install on an empty Jira site (see §1). The panel on an empty epic
   shows "No history yet" and the demo-data prompt — it scores nothing it
   cannot see.
2. Seed the demo project: `npm run seed` (scripts/seed-demo.mjs; needs
   JIRA_SITE/JIRA_EMAIL/JIRA_API_TOKEN) or follow docs/DEMO-SEED.md by hand
   (~5 minutes). It builds SHIP-12 (86 Ready) and SHIP-27 (34 Not ready) —
   bundled fixtures, clearly labelled DEMO DATA.
3. Or click "View demo data" in the panel: the same two epics render from
   fixtures, labelled as sample data.
4. Expected after seeding: SHIP-12 86 Ready, SHIP-27 34 Not ready, each
   with evidence + next actions.

## 4. MCP test (Best app with Atlassian MCP bonus)

1. Enable external MCP exposure (§1). Connect an MCP client (MCP
   Inspector, Claude Desktop, Cursor, VS Code MCP) to
   https://mcp.atlassian.com/forge/cc9d2c11-d724-4221-b7a9-6d7ff4a09686 —
   the server asks for a site + OAuth consent first. A `skill.md` for
   third-party agents is in the repo root.
2. `get-readiness {"issueKey": "SHIP-1"}` — expect score 41, band Not
   ready, gate critical-blocker naming SHIP-5, source "twg+jira" (or
   "jira-only" if Teamwork Graph is unavailable — same score either way),
   and `identity: "user"` (the read runs as you, permission-filtered).
3. `list-blockers` — expect 1 blocker with the full contract: key SHIP-5,
   summary "Payment provider sandbox down", status Backlog, priority
   Highest, and a real deep link
   (https://aldyfitry67.atlassian.net/browse/SHIP-5).
   `list-missing-context` — expect the overdue due date, the two open
   children, the missing test evidence (the decision page is linked now,
   so that finding is gone), each with a next action and a real link
   (no `url: null` anywhere).
4. `simulate-what-if {"issueKey": "SHIP-1", "resolveBlockers": "SHIP-5"}`
   — expect before 41 (Not ready), after 56 (At risk), delta +15, gate
   cleared.
5. `get-release-readiness {"projectKey": "SHIP"}` (fix round 12) —
   expect the roll-up: one version group "Unreleased" with worstScore
   41, band Not ready, openBlockers 1, epics ["SHIP-1"], and the same
   SHIP-1 row (41, Not ready), `identity: "user"`. A release is only as
   ready as its worst epic. With `{"projectKey": "SHIP", "version":
   "Unreleased"}` expect that release alone. An unknown version is an
   error that lists the known names, never an empty success.
6. The MCP answers and the panel score are the same deterministic engine —
   the numbers must match.

## 5. Drift trigger verification (exact steps)

The trigger re-scores an issue when it changes, so the score history grows
without anyone opening the panel. Five events are subscribed (manifest.yml
`trigger` module): `avi:jira:updated:issue` (any FIELD modified),
`avi:jira:commented:issue` (a comment created or edited),
`avi:jira:assigned:issue` (assignee changed) and
`avi:jira:created:issuelink` / `avi:jira:deleted:issuelink` (a link created
or deleted). The handler logs `drift-trigger-received` on entry — look
for that line FIRST: if it is absent, the event was never delivered by
the platform, which is not a handler bug.

**Field change (the reliable stimulus — use a REAL scoring field):**

1. Open SHIP-2 ("Migrate sandbox credentials") in Jira.
2. Set its due date to 2026-11-20 (a past date — a scoring field; the
   score of SHIP-2 itself drops, so a new TrendPanel point IS expected
   for SHIP-2). This does not change SHIP-1's score (children are
   counted by status, not by due date).
3. Wait at least 5 minutes. Forge delivers trigger events on a platform
   queue that can take minutes — checking after 1 minute proves nothing.
4. In the Atlassian Developer Console → ShipCheck → Production → Logs,
   look for all THREE lines for SHIP-2 (no panel open during the wait):
   `drift-trigger-received`, `drift-trigger-done` (with
   `eventType: "avi:jira:updated:issue"`) and `readiness-computed` for
   the same key. The log lines are the proof.
5. Optionally revert the due date afterwards (another trigger event —
   expect the same three lines again).

Do NOT use a label as the stimulus: adding the label
`shipcheck-verify` to SHIP-2 produced NO `updated:issue`
invocation in the Forge logs within 1 hour (only the `commented:issue`
invocation at 19:59:30 UTC; confirmed again by diagnose-logs run
47196271677). The events reference says `updated:issue` fires "when any
field on an issue is modified", so a label change SHOULD fire it — the
missing invocation is a delivery/test question, and the due-date test
above settles it with a field the engine actually scores.

**Comment (verified live):**

1. Post any comment on SHIP-1.
2. Wait at least 5 minutes.
3. Look for `drift-trigger-done` with
   `eventType: "avi:jira:commented:issue"` and key SHIP-1, plus
   `readiness-computed` for SHIP-1. Verified live 3 Dec 19:59:30 UTC
   (score 49, source "jira-only"). No new TrendPanel point is expected
   (score unchanged at 49) — the log lines are the proof.

**Assignment:**

1. Assign SHIP-2 to yourself (or change its assignee).
2. Wait at least 5 minutes.
3. Look for `drift-trigger-done` with
   `eventType: "avi:jira:assigned:issue"` and key SHIP-2. The score
   depends on assignee load, and per a Jan 2026 Developer Community
   report `updated:issue` is not reliably delivered for assignments
   unless the assigned event is subscribed too. Unassign afterwards to
   restore the demo data.

**Link create/delete:**

1. Link SHIP-2 to SHIP-3 with link type "relates to" (NOT "is blocked
   by" — a blocker link would change SHIP-1's score; "relates to"
   changes no score, so the log lines are the proof).
2. Wait at least 5 minutes.
3. Look for `drift-trigger-done` with
   `eventType: "avi:jira:created:issuelink"` for BOTH SHIP-2 and SHIP-3
   (the handler re-scores both ends of the link).
4. Delete the link again and wait 5 minutes — expect
   `drift-trigger-done` with `eventType: "avi:jira:deleted:issuelink"`
   for both keys. Link changes do NOT fire `updated:issue` (no UPDATED
   issuelink event exists), so without these events a linked/unlinked
   blocker would never re-score the epic. Web-link (remote link) changes
   fire NO Forge event at all (JRACLOUD-96013) — a known platform gap;
   the panel re-reads remote links on every load instead.

**Why this matters:** an early verification used a comment as the
stimulus for `updated:issue` — but on Jira Cloud, comments do NOT fire
`updated:issue` (comments were removed from issue_updated; the Atlassian
Forge events reference lists `avi:jira:commented:issue` as the separate
comment event). The trigger code was not at fault; the test was. The
comment event closes the gap.

## 6. PR test (GitHub + Bitbucket API read — dev-status 401 is permanent)

Status on the demo site: GitHub for Jira ("GitHub for Atlassian" v6.12.0)
is INSTALLED and the GitHub org (HasanAsgap) IS connected since 4 Dec
2026 02:42 WIB ("HasanAsgap is now connected!", All repos). The
dev-status read STILL returns 401 for the app — and it always will: the
Forge product-REST reference says an operation must support OAuth 2.0
and "Only /rest/api/3 paths are supported", and
`/rest/dev-status/1.0/…` is not under `/rest/api/3`, so "Calling an
unsupported operation with asUser() returns a 401" (same 401 "scope does
not match" in the Atlassian Community, 2025-04-16). Connecting the org
syncs PR data into Jira but cannot change how the endpoint authenticates
Forge tokens. Control experiment (diagnose-pr run 47196265113, 4 Dec
03:28 WIB): the same endpoint with the site-owner API token answers 200
with 0 PRs and no errors — it works with user credentials and rejects
only Forge tokens. (It returns 0 PRs even with user credentials because
PR #1's title/branch do not mention SHIP-1 — dev-status was never going
to feed PR #1 anyway.)

So the app no longer uses dev-status at all. It reads PRs live from the
GitHub API (`src/github.js`, G2 layer D) using the remote
link already on the issue:

1. Open SHIP-1 in the panel. PR #1 is linked from the issue and is
   closed + merged (verified via the GitHub API 4 Dec 2026) — expect it
   shown with state MERGED and the score unchanged at 49 (a merged PR is
   never deducted).
2. For the live deduction test, link an OPEN PR from SHIP-1 (any
   post-deploy PR — the docs/zip PRs work), then open the panel:
   - PR unapproved + checks failing → score 31 (49 − 18:
     prUnapprovedEach 8 + prFailedChecksEach 10), finding
     "pull-requests", severity high.
   - PR approved + checks passing → score 49 (deduction 0).
   - PR unapproved only → score 41 (deduction 8).
   These three cases are locked in as unit tests (src/scoring.test.js,
   "live SHIP-1" tests, incl. the GitHub-API variants) — the engine
   already computes them; the live test proves the GitHub-API read feeds
   the engine.
3. Optional PAT: on the Release Dashboard, the "GitHub PR read" card
   accepts a fine-grained read-only PAT (5,000/hour instead of the
   60/hour shared-IP quota; the token is write-only and never shown
   back). Without a PAT the reads still work for public repos until the
   shared quota is dry — a PR that cannot be read stays remote-link
   UNKNOWN and is NEVER deducted (counts.prsFromRemoteLinks: 0 on the
   demo site, because PR #1 reads cleanly as MERGED).
4. The panel reads PR #1 live via the GitHub API (state MERGED, never
   deducted). The remote-link fallback (review state unverified, never
   deducted) remains only for a PR the API cannot read.

Bitbucket PRs (G2 layer D2, fix round 10): the same path works for
Bitbucket — link a Bitbucket PR from the issue (Web Link, paste the
`bitbucket.org/<workspace>/<repo>/pull-requests/<n>` URL) and the app
reads it live from the public Bitbucket API (`src/bitbucket.js`, no
auth for public repos, no new scope; egress `api.bitbucket.org` in
`manifest.yml`). No Bitbucket workspace needs to be linked in Jira for
this read — it is by PR URL from the public API. If the workspace is
private, unlinked, or unreachable, the API answers 404 and the PR falls
back to the UNKNOWN remote-link signal (never deducted). State mapping:
OPEN → OPEN, MERGED → MERGED, DECLINED/SUPERSEDED → DECLINED (never
deducted as unapproved); approval = latest deciding participant; a
FAILED build status sets checksFailed. Verified live 4 Dec 2026 (anonymous):
`atlassian/atlassian-event` PR #20 MERGED, PR #1 DECLINED with
participants, and the statuses endpoint answers. A private Bitbucket PR
answers 404 and falls back to the UNKNOWN remote-link signal — never
deducted. The live deduction test in step 2 works identically with a
Bitbucket PR (same expected scores 31/49/41). On the demo site no
Bitbucket PR is linked yet — the feature is proven by the live API
reads above + `src/bitbucket.test.js` (5 tests), not by a demo-site
link.

## 7. What is deliberately NOT claimed

- **No fake PRs.** If a linked PR cannot be verified, it is shown with
  review state UNVERIFIED (`counts.prsUnknown: true`) instead of being
  reported as 0 PRs. A remote-link PR is always labelled UNKNOWN.
- **No LLM in the score.** The score is a deterministic formula
  (src/scoring.js, 161 unit tests). $0 LLM cost — no model is invoked
  anywhere in the scoring path.
- **Demo data is labelled.** SHIP-12 (86) / SHIP-27 (34) are bundled
  fixtures, shown only via "View demo data" or the seeder, clearly labelled
  DEMO DATA. The live SHIP-1 numbers (49 / 49 → 64) are real Jira data.
- **Video v5 is 49-era.** The v5 clip opens with the problem, then shows
  a recorded live terminal session on SHIP-1 (49 Not ready, list-blockers
  full contract, what-if 49 → 64) closing on real browser screenshots of
  the live panel at 49, all recorded 4 Dec 2026. (File, duration
  and sha256: see docs/DEVPOST-FINAL.md Field 10.) The closing panel
  stills are real browser captures from 3 Dec 2026 — score, gate and
  findings identical to live, only the small footnote note line predates
  the current note text (shown verbatim in the terminal clip).
- **Not on the Marketplace.** ShipCheck is deliberately NOT listed on the
  Atlassian Marketplace: the installation link installs this exact build,
  so judges test the code in this repo, not a frozen store listing.

## 8. Audit map — every file the judge should read

If time is short, read these first —
they are the whole engine, the panel, and the proof. Base:
https://github.com/HasanAsgap/shipcheck/blob/main/

Core (read in this order):
- `src/scoring.js` — the deterministic score formula + weights + bands
  (the 49 and the 49 → 64 live here).
- `src/actions.js` — panel actions + `makeResolver` + the what-if engine
  + the MCP release roll-up (`get-release-readiness`, fix round 12).
- `src/validator.js` + `src/riskcache.js` — the ship-gate
  workflowValidator (warn/note/block per project, add-only risk cache,
  fail-open, key-only block errors — fix round 12) — see §9 for how to
  verify it live.
- `src/storage.test.js` — KVS key isolation: `gate-mode:`,
  `gate-last-run:`, `risk-cache:`, `history:`, `project-config:` cannot
  collide across purposes/scopes (fix round 12).
- `scripts/simulate-fail-open.mjs` — runnable fail-open simulation
  (labelled SIMULATION, not live Forge) + anti-leak probe; output in
  `docs/evidence/fail-open-simulation-round12.json`.
- `src/trigger.js` — drift-trigger handler: `issueIdsFromEvent`,
  subscribed events (`updated` / `commented` / `assigned` /
  `created:issuelink` / `deleted:issuelink`), `drift-trigger-received`
  logging.
- `src/github.js` — PRs read live from api.github.com (G2 layer D):
  open → OPEN, merged → MERGED, closed → DECLINED; approval + check
  deductions 18/8/0.
- `src/index.js` — Forge entry: panel, dashboard, trigger, MCP tool
  registration. Admin gates live here: `saveProjectConfig` needs a
  project admin, `saveGithubPat` / `clearGithubPat` need a site admin.
- `src/jira.js` / `src/prs.js` — Jira reads (Teamwork Graph + REST,
  asUser first) and the PR fallback chain (remote link → GitHub API;
  dev-status is never called).
- `manifest.yml` — modules, scopes (`storage:app`), trigger
  subscriptions, MCP exposure, egress (`inScopeEUD: false`), and the
  `jira:workflowValidator` module (`shipcheck-ship-gate`,
  company-managed + team-managed).
- `static/shipcheck/src/App.jsx` — the panel + dashboard UI (gauge,
  NO-GO banner, findings, what-if, dependency graph, TrendPanel,
  "GitHub PR read" card, Project scoring settings, Ship-gate settings,
  Release roll-up).
- `src/versions.js` + `src/jira.js` (Release roll-up, fix round 9) —
  `groupEpicsByVersion` groups the dashboard rows by fixVersion (group
  score = worst epic score, group band = worst epic band; epics with no
  fixVersion land in "Unreleased"). The rows come from
  `collectProjectReadiness` (`src/jira.js:549-564`: the JQL fetches
  `fixVersions`, `versionsOf` maps them, `result.rollup` is computed
  server-side); the dashboard renders it from `res.rollup`
  (`static/shipcheck/src/App.jsx:603,643-650`). Covered by
  `src/versions.test.js` (5 tests). Live proof: the MCP tool
  `get-release-readiness` (fix round 12) exposes the roll-up directly —
  `docs/evidence/mcp-live-output-SHIP-1-round12.json` (single
  "Unreleased" group, worst score 49, band Not ready, plus the filtered
  call for version "Unreleased"). The round-10 file below
  (`rollup-live-round10.json`) is the pre-MCP proof: the real function
  run in Node against the live SHIP-1 row from the fresh MCP call.

Proof (all live, all dated):
- `docs/evidence/mcp-live-output-SHIP-1-round12.json` — fresh MCP run,
  4 Dec 2026 (round 12, post-deploy run 47244663357): **5/5 tools**,
  SHIP-1 49 Not ready, identity "user", list-blockers full contract,
  what-if fixture delta 0 (as expected), and the NEW
  `get-release-readiness` roll-up (Unreleased worstScore 49, Not ready)
  + the filtered call for version "Unreleased".
- `docs/evidence/mcp-whatif-SHIP-5-round12.json` — the same session's
  REAL what-if (resolve SHIP-5): 49 → 64 (+15), gate cleared, identity
  "user".
- `docs/evidence/fail-open-simulation-round12.json` — SIMULATION (not
  live Forge): the validator's fail-open paths run with the real pure
  functions (`decideShipGate`, `evaluateGateRead`) and stubbed Forge
  I/O — live read fails → allow + `ship-gate-fail-open` log; pipeline
  throws → allow + log; stale cache → allow; control case still blocks;
  block error carries the key only, never the cached summary
  (anti-leak). All 6 cases pass. Same paths are unit-tested
  (`src/validator.test.js`, 22 tests).
- `docs/evidence/mcp-whatif-SHIP-5-round11.json` — the same session's
  REAL what-if (resolve SHIP-5): 49 → 64 (+15), gate cleared, identity
  "user". Run with a round-11 copy of `mcp-client/whatif-ship5.mjs`
  (the shared client hardcodes the SHIP-40/pr-9 fixture; the copy
  only changes the output filename, so the round-9 file is untouched).
- `docs/evidence/mcp-live-output-SHIP-1-round10.json` — fresh MCP run,
  4 Dec 2026 (round 10): SHIP-1 49 Not ready, identity "user",
  list-blockers full contract, what-if fixture delta 0 (as expected).
- `docs/evidence/mcp-whatif-SHIP-5-round10.json` — the same session's
  REAL what-if (resolve SHIP-5): 49 → 64 (+15), gate cleared, identity
  "user".
- `docs/evidence/rollup-live-round10.json` — the Release roll-up
  computed by the real `groupEpicsByVersion` from the live SHIP-1 row
  (see the roll-up bullet above for the code citations and the honest
  limits).
- `docs/evidence/mcp-live-output-SHIP-1-round9.json` — fresh post-deploy
  MCP run (get-readiness + list-blockers + list-missing-context +
  simulate-what-if with the fixture), 4 Dec 2026:
  SHIP-1 49 Not ready, identity "user", list-blockers full contract,
  what-if fixture delta 0 (as expected).
- `docs/evidence/mcp-whatif-SHIP-5-round9.json` — the same session's
  REAL what-if (resolve SHIP-5): 49 → 64 (+15), gate cleared, identity
  "user". Run with `mcp-client/whatif-ship5.mjs` (the shared client
  hardcodes the SHIP-40/pr-9 fixture).
- `docs/evidence/mcp-live-output-SHIP-1-round9-predeploy.json` — the
  same 4/4 tools run BEFORE the deploy (same numbers: SHIP-1 49,
  identity "user"), so the deploy changed nothing live.
- `docs/evidence/mcp-terminal-session-round8.txt` — the round-8 run as a
  verbatim terminal transcript, plus the recorded pty session behind
  the v5 video clip (14.0 s, exit 0).
- `docs/evidence/` (older files) — round-8 snapshot (score 49, 4 Dec
  2026), round-7 snapshot (score 49, 4 Dec 04:16 WIB), round-4 snapshot
  (score 39, pre-link): kept for history, labelled by era in
  docs/evidence/README.md.
- `docs/DEVPOST-FINAL.md` — the submission text (Fields 1–11) + the
  verification table with every live check and its date.
- `README.md` — install, live numbers, Known limits (one version).
- `skill.md` — the third-party-agent skill for the MCP tools.

## 9. Ship-gate validator verification (jira:workflowValidator)

The manifest registers a `jira:workflowValidator` module
(`shipcheck-ship-gate`, function `validateShipTransition`,
`projectTypes: ['company-managed', 'team-managed']`). It enforces the
ship gate at the transition itself: in **block** mode it refuses the move
to Done while a Highest/Critical blocker is open. Default mode is
**warn** (never blocks). A fourth mode, **note** (fix round 12), allows
the transition and records the override reason as an audit comment —
the middle ground between warn (silent) and block (refuse).

**ATTACH THE VALIDATOR FIRST — declaring it is not enough (fix round
11, the 4 Dec 2026 live-test finding):** declaring
`jira:workflowValidator` in the manifest only REGISTERS the validator
in Jira. A project admin must still ADD it to a workflow transition
before Jira ever invokes it — Atlassian's own workflow-validator
tutorial ("Add the app to your workflow"): open Advanced workflow
configuration, add a validator, select the one matching the manifest
`name`, publish the workflow updates. Exact steps for a
company-managed project: Project settings > Workflows > open the
workflow the project uses > Edit > select the transition to Done >
Validators > Add validator > "ShipCheck ship gate" > Add > Publish.
(Team-managed: Project settings > Issue types > select the issue type >
Edit workflow > the Done transition > add the validator.) Until this is
done, the validator NEVER RUNS: no mode setting matters, no decision
is logged, and nothing fails open — there is simply no gate. The 4 Dec
2026 live test proved it on the demo site: block mode saved, a fresh
epic (SHIP-6) + Highest blocker (SHIP-7) linked "is blocked by", and
SHIP-6 still sailed to Done with ZERO `ship-gate-decision` log lines.
The function was never called. Every invocation now records a last-run
marker in KVS (`gate-last-run:<PROJECT>`, src/gatemode.js), and the
settings page shows it — "Validator last ran …" or "has never run on
this project yet" — so an admin can tell "not attached" apart from
"broken" without reading logs. The app itself cannot detect attachment
(the workflow APIs need a Jira admin's permission, which the app's
scopes do not include); the last-run marker is the detection.

**Setting the mode — no curl needed anymore (fix round 9):** a project
admin opens Project settings > ShipCheck in Jira
(`jira:projectSettingsPage`, key `shipcheck-project-settings`) and picks
off / warn / note / block. The page writes to Forge KVS — no new scope
(storage:app is already held) and no REST call. The curl path still
works: the mode also lives in the Jira project property
`shipcheck-ship-gate`, set with your own Jira API token (a project admin
sets it; the app does not write the property — its `write:jira-work`
scope, added in round 15, posts audit comments on the epic only). READ ORDER: the settings page (KVS) wins over the project
property, which wins over the default (warn). The settings page shows
which source is in effect, and after saving it prints the one REST call
that mirrors the value into the property.

**Link direction — create the link FROM the epic (fix round 13):** a
"Blocks" link has two faces. The correct direction is from the epic:
open the EPIC, Add link, choose "is blocked by", pick the bug. The
same physical link created from the BUG side (open the bug, "is blocked
by", pick the epic) looks like an outward "blocks" link on the epic —
and before round 13 the validator only read the inward face, so that
backwards-created link sailed through Block mode with no error at all
(proven live on the demo site, 4 Dec 2026 08:55 WIB: SHIP-10 linked
from the bug side, mode block, transition went through, decision
"allow"). Since round 13 the validator, the panel, the scoring engine
and the MCP list-blockers tool read BOTH faces (src/links.js), so a
backwards-created link can never silently disarm the gate. Trade-off,
stated plainly: an outward "blocks" link is ambiguous — it can also
mean the epic genuinely blocks the other issue (the bug waits on the
epic). Treating it as a blocker is fail-CLOSED for that key: the
transition is refused and the error names the key, so the direction can
be corrected (or the mode set to warn). A silent allow in Block mode is
worse than a visible, correctable refusal.

**How it enforces without a user:** the validator has no user, so
it cannot read live blockers the way the panel does. It enforces TWO
sources, from ONE live read at transition time:
1. An add-only risk cache in Forge KVS (`src/riskcache.js`): every
   readiness computation records the open Highest/Critical blockers it
   found, and a blocker leaves the cache only on positive evidence of
   Done.
2. LIVE DISCOVERY (fix round 9 — the cold-start close): the validator
   reads the issue's live blocker links as the app and enforces any
   open Highest/Critical blocker it finds there, even if the epic was
   never opened before and nothing is cached. Since fix round 13 both
   faces of a "Blocks" link count (see "Link direction" above) — a link
   created from the bug side used to sail through Block mode (proven
   live 4 Dec 2026 08:55). The old limit — "a Highest blocker on an
   epic nobody has opened yet sails through" — is closed.
One live read serves both purposes (confirm cached keys + discover new
ones), so a never-opened epic no longer sails through.

**No-leak rule (why discovery is key-only):** the live read runs as the
app, so its summaries are NEVER used. A discovered blocker is recorded
in the cache and named in the error by KEY only — the key is already
visible to anyone who can view the epic (it is on the epic's own link
list). Since fix round 12 the same holds for CACHED blockers: the block
error is key-only ALWAYS — a cached summary is never printed, because
the cache is shared across viewers (the round-10 judge found the real
SHIP-5 summary in an error message). The summary lives in the panel
(read as the viewer), never in a validator error. A link whose
priority is not readable is NOT critical (fail-open for that key).
Entries expire after 24 h. Any failure — the live read failed, mode
unreadable, unexpected error — fails OPEN: the transition goes through
and the validator logs `ship-gate-fail-open`.

**Steps (on your own clean site, company-managed project; team-managed
also supported):**

0. ATTACH the validator to the Done transition first (see the block
   above): Project settings > Workflows > edit the workflow > select
   the transition to Done > Validators > add "ShipCheck ship gate" >
   Publish. Skip this and every step below passes vacuously — the gate
   never runs. (If the workflow is shared with other projects, copy it
   for this project first, or accept that the gate applies to all of
   them.)
1. Install the app and seed the demo project (§3). (Opening SHIP-1 in
   the panel once still records SHIP-5 in the risk cache — but it is
   no longer required: step 3b works on a never-opened epic too.)
2. Default mode is warn: move SHIP-1 to Done — the transition goes
   through. In the Forge logs look for `ship-gate-decision` with
   `decision: "warn"` (or `"allow"` if no critical blocker is open).
   The settings page now also shows "Validator last ran …" — if it
   still says "has never run", the validator is not attached: go back
   to step 0.
3. Set block mode — either way:
   a. On the settings page: Project settings > ShipCheck > Block >
      Save gate mode (project admin only; a non-admin gets "Only a
      project admin can change the ship gate for SHIP.").
   b. Or with your own token:
      `curl -u you@example.com:YOUR_API_TOKEN -X PUT https://YOUR_SITE.atlassian.net/rest/api/3/project/SHIP/properties/shipcheck-ship-gate -H 'Content-Type: application/json' -d '{"mode":"block"}'`
      (a bare string `"block"` works too). Verify with a GET on the same URL.
4. Try to move SHIP-1 to Done again — the transition is REFUSED, and the
   error names the blocker key (SHIP-5) and how to proceed (resolve the
   blocker, or set the mode back to warn). The error names the KEY only —
   never a summary (fix round 12: cached summaries are never printed,
   even for cached blockers).
5. Note mode (fix round 12): set the mode to note on the settings page,
   then move SHIP-1 to Done — the transition goes through. The Forge log
   carries `ship-gate-decision` with `decision: "note"` and the settings
   page's last-run marker records it, and the validator posts an audit
   comment on the epic — together, that is the audit trail. The validator
   cannot ask for a reason mid-transition, so the reason comes from the
   settings page (override reason, round 14) — no manual comment is
   needed anymore.
6. Set the mode back to warn (`{"mode":"warn"}` on the settings page,
   or the same curl) or delete the property — the transition goes
   through again.
7. Off mode (`{"mode":"off"}`) disables the gate entirely (the validator
   still logs its decision).

**Cold-start check (the round-9 fix, step 3b):** on a FRESH epic that
has never been opened in the panel, link a Highest blocker to it, set
block mode, and move it to Done — the transition is REFUSED even though
nothing was ever cached. The Forge log entry carries
`"discovered": ["<BLOCKER-KEY>"]`. Before round 9 this transition went
through; that is the gap this round closes.

**What the validator cannot do (honest limits):** a blocker whose
priority is not readable from the link response is not treated as
critical (fail-open for that key); a blocker linked AFTER the transition
already passed is not caught until the next transition; the cache is
per-project storage, never shared across projects. An outward "blocks"
link is treated as a blocker too (fix round 13 — the fail-closed
trade-off in "Link direction" above): an epic that genuinely blocks an
open Highest/Critical issue will have its own Done transition refused
in Block mode until the link direction is corrected or the mode is set
to warn. KVS keys are
namespaced per purpose (`gate-mode:`, `gate-last-run:`, `risk-cache:`,
`history:`, `project-config:` — `src/storage.test.js`, fix round 12),
so settings for one project or purpose can never collide with
another's. The validator writes to Jira in exactly one way: an automatic audit comment on the epic for `note` / `block` / `reviewer-approved` decisions (round 15, `write:jira-work`, best-effort, deduped) — it never changes a gate decision and never writes anything else. It also cannot detect whether it is attached to a
workflow at all (the workflow APIs need a Jira admin's permission,
which the app's scopes do not include) — the last-run marker on the
settings page is the only attachment signal. In note mode it posts the override reason as a Jira comment itself
(`write:jira-work` scope, round 15) — the audit trail is the Forge log +
last-run marker + the audit comment on the epic; no manual comment is
needed.

**Two different "the gate did not block" — do not confuse them:**
(a) NOT ATTACHED: the validator never runs, no decision is logged, no
fail-open entry appears, and the mode setting is irrelevant. The
4 Dec 2026 demo-site test was this case. (b) ATTACHED BUT THE READ
FAILED: the validator runs, lets the ship through, and logs
`ship-gate-fail-open` — that is the designed fail-open, and it IS
logged. "The gate always fails open" describes (b) only; it never
describes (a).

**Demo-site live test — PASSED 4 Dec 2026 (parent, browser):** the steps above are written for the judge's own
clean site. On the demo site they were run by the parent in a browser
with the project admin role already fixed (aldyfitry67@gmail.com was
added to Administrators on SHIP on 4 Dec 2026). Exact procedure, with restore:
0. ATTACH the validator first (this is the step the 4 Dec 2026 attempt
   was missing): Project settings > Workflows > open the workflow the
   SHIP project uses > Edit > select the transition to Done >
   Validators > add "ShipCheck ship gate" > Publish. The project admin
   role is already fixed (aldyfitry67@gmail.com was added to
   Administrators on SHIP on 4 Dec 2026), so the settings-page save
   works — only the workflow attach is still open.
1. Open Project settings > ShipCheck on the SHIP project, set mode
   Block, Save (project admin only). The page shows the validator's
   last-run status once it has run.
2. Create a fresh test epic (e.g. "Validator test epic") + a fresh
   Highest bug (e.g. "Validator test blocker"), link the bug to the
   epic as "is blocked by" — FROM THE EPIC SIDE: open the epic, Add
   link, "is blocked by", pick the bug. (Since fix round 13 the
   validator also recognises the link created from the bug side, but
   the epic-side direction is the correct one — see "Link direction"
   above.)
3. Try to move the test epic to Done — expect REFUSED, the error naming
   the blocker key; the Forge log carries `ship-gate-decision` with
   `decision: "block"` and `"discovered": ["<BLOCKER-KEY>"]` (live
   discovery, step 3b above). The settings page should now show
   "Validator last ran …" for SHIP.
4. Set the mode back to warn on the settings page; the transition goes
   through.
5. RESTORE the demo baseline: delete both test issues and confirm the
   mode is warn — the live dashboard must show SHIP-1 only, score 49.
   Do NOT move SHIP-1 itself to Done: the video and all evidence quote
   SHIP-1 at 49 Backlog.
   RESULT (4 Dec 2026 07:35–07:44 WIB): the re-test PASSED with step 0
   done — epic SHIP-8 + Highest blocker SHIP-9, move to Done REFUSED
   with the exact error text naming SHIP-9; Forge log (Production,
   4 Dec 00:40:57 UTC): `{"shipcheck":"ship-gate-decision","issueKey":
   "SHIP-8","mode":"block","decision":"block","blockers":["SHIP-9"]}`,
   function validateShipTransition, module key shipcheck-ship-gate,
   v5.1.0, Invocation ID 9c8fa707-64c0-4561-b8bb-01ef3a32b254. The
   settings page showed "Validator last ran 4/12/2026, 07.40.57 on
   SHIP-8 — decision block (mode block)", and after the warn re-test
   "…07.42.36 on SHIP-8 — decision warn (mode warn)". Restore
   confirmed: SHIP-8 + SHIP-9 deleted permanently, mode Warn, board
   Backlog SHIP-1/2/3/5, Done only SHIP-4. SHIP-1 NEVER moved to Done.
   NOTE — the FIRST attempt (07:00–07:15 WIB the same day) ran steps
   1–5 WITHOUT step 0 and the transition sailed to Done with zero log
   lines. That is the evidence the validator was never attached; it is
   not evidence the validator logic is broken. The claim "the validator
   stops the move to Done" is now PROVEN live.

**Live-test status (honest):** the validator's decision core is covered
by unit tests (142/142, including the live-discovery cases and the
link-direction cases in `src/validator.test.js` + `src/links.test.js`, the mode-storage and last-run cases in
`src/gatemode.test.js`, the KVS-isolation cases in
`src/storage.test.js`, and the Bitbucket PR-read cases in
`src/bitbucket.test.js`), `forge lint` is green in CI — and a REAL Jira
transition test HAS PASSED on the demo site (4 Dec 2026 07:35–07:44
WIB, browser, WITH the validator attached — see the result above).
The fail-open paths are covered by unit tests + the runnable
simulation `scripts/simulate-fail-open.mjs`
(`docs/evidence/fail-open-simulation-round12.json`, labelled
SIMULATION — the handler runs only inside Forge, so a live forced
exception cannot be induced without breaking the site). What is NOT
yet live-tested: the note-mode transition on a real site (the mode,
decision, and audit trail are unit-tested; the browser re-test for
note mode is still open for the parent).

### Round 14 — deployed v5.4.0 (4 Dec 2026, deploy run 47323377861)

- **P0-4(a) gate override reason (Shipcast "Reason" parity, no new scope):** settings field → KVS `gate-override-reason:<PROJECT>`; the validator attaches the stored reason to every `note` decision in the Forge log + last-run marker. Scope stays 13. 5 new tests (`src/gatemode.test.js`).
- **P1-6 two new engine checks (ShipGuard parity):** open SEV-1/2 incidents that collide with the epic (component/label match; no comparator → any open incident counts; Done never counts) deduct −10 each, capped −20, SEV-1 = blocker; runbook pages linked from the epic that are stale >90 days deduct −8 (no linked runbook = "unknown" note, not a deduction). 9 new tests (`src/scoring.test.js`). Incident deduction is proven by unit tests only — no live SEV-1/2 incident exists on any project.
- **P1-8 TWG people context (ReleaseReady parity):** panel "Who holds the open work" + MCP `people` (displayName, openCount, teamNames). Proven live on SBOX-1/SBOX-12 (`people: Hasan Asgap, openCount 12, teamNames: []` — no team membership found for this user, shown as "team unknown", not an error). 5 new tests (`src/twg.test.js` + `src/actions.test.js`).
- **P0-5 seeder live on a clean sandbox project (SBOX):** SBOX-1 "Checkout revamp" scores **89 Ready**; SBOX-12 "Billing migration" scores **37 Not ready** (blocker SBOX-25 Highest, overdue, 6/12 children open, no decision page, no test evidence, overload). The SBOX-12 link (`SBOX-12 is blocked by SBOX-25`) is proven by the score itself (52 without the link, 37 with it). Lesson: the Jira REST link path is case-sensitive — `POST /rest/api/3/issueLink` (capital L), not `issuelink` (404). The seeder is idempotent (re-run reuses existing issues, 0 duplicates). SHIP untouched (SHIP-1 still 49).
- **P0-4(b) scope analysis:** adding `write:jira-work` (auto audit comment + second-person Reviewer mode) is the remaining Design gap vs Shipcast — decision: parent/AL before 10 Dec (round 15). Without it, the honest Known limit is "auto audit comment + second-person approval not implemented — needs write:jira-work, deliberately not requested".
- **Video v7 shot-list:** opens with the reversed-link Block refusal (30 s), then note-mode + override reason, MCP live 5 tools post-v5.4.0, SBOX onboarding, people section, end card with re-runnable numbers (161/161, v5.4.0, public repo).
- **Numbers this round:** tests **161/161** (142 + 19 new), `npm run validate` PASSED, deployed **v5.4.0** (main HEAD 58b0a2a1, deploy run 47323377861, 21/21 green), MCP live 5/5 post-deploy (SHIP-1 49, what-if 49 → 64, roll-up Unreleased 49). Evidence: `docs/evidence/*-round14.json` (4 files).

### Round 15 — deployed v6.0.0 (4 Dec 2026, deploy run 47328157681)

- **Scope `write:jira-work` (13 → 14 scopes, P0-4(b) Opsi A):** auto audit comment + second-person Reviewer mode, built as one package. Re-consent via `forge install --upgrade --confirm-scopes` — deploy log: "Your app will be upgraded with the following additional scopes: - write:jira-work" → "✔ Upgrade complete!" in Jira AND Confluence. Reinstall + retest done 4 Dec 2026 (limit 10 Dec). `npm run validate` PASSED, 0 errors, 0 warnings — scopes: 14.
- **Auto audit comment (`src/audit.js`, 10 new tests):** the validator posts a comment on the epic for `note` / `block` / `reviewer-approved` decisions only (never for `warn` / `allow` / `off` — anti-spam); blocker named by KEY only (anti-leak); override-reason + second-person-approval lines when present; dedupe via KVS signature `audit-last:<ISSUE>`; never throws — a failed post is logged (`ship-audit-comment-failed`) and the gate decision never changes. Default poster: POST `/rest/api/3/issue/{key}/comment` as the app.
- **Reviewer mode (`src/reviewer.js`, 14 new tests):** second-person approval — approver must NOT be the current assignee; stored in KVS `gate-approval:<ISSUE>` with score + band + full critical-blocker set at approval time; EXPIRES when a new critical blocker appears or the score drops; the validator re-checks approval live at every transition (the panel never decides). Toggle in settings (`gate-reviewer:<PROJECT>`, default OFF) + ReviewerPanel on the issue panel. Narrow fail-CLOSED carve-out, documented: an approval that cannot be read is not an approval (block stands); every other failure stays fail-open.
- **Live browser test of Reviewer + audit comment (script in ronde-15 report §8):** DONE — the live test found the P0 validator timeout (25 s, 7/7 SHIP + 2/2 SBOX Note), fixed in round 16; live re-test of the fix in progress at time of writing (script in ronde-16 report §7, expectations updated: transitions must now succeed, comments may arrive late via trigger). (Reinstall + MCP retest above already done 4 Dec.)
- **Numbers this round:** tests **185/185** (161 + 24 new: reviewer 14, audit 10), `npm run validate` PASSED, deployed **v6.0.0** (main HEAD 66d1453f, deploy run 47328157681, 21/21 green), MCP live 5/5 post-deploy (SHIP-1 49, what-if 49 → 64, roll-up Unreleased 49). Evidence: `docs/evidence/*-round15.json` (2 files).

### Round 16 — deployed v6.1.0 (4 Dec 2026, deploy run 47334198596)

- **P0 validator timeout 25 s — root cause measured, not guessed:** every transition that posted an audit comment timed out at Forge's 25 s limit (7/7 SHIP, 2/2 SBOX Note — found by the round-15 live browser test). The `ship-gate-decision` line WAS logged but NO `ship-audit-comment-posted`/`-skipped`/`-failed` line ever appeared — the function died INSIDE `await postAuditComment`, after the POST reached Jira (the comments really were posted). Structural count of the round-15 verdict path: up to **11 sequential network hops** before the verdict returned (mode, risk cache, live issue, recordRisk, reviewerEnabled, approval, override reason, last-run marker, dedupe get, comment POST, dedupe set) — each Forge/Jira hop costs seconds on a cold path, so adding the comment POST pushed the total past 25.00 s. (Live per-phase latency could not be measured from the VM — no Jira token there; the fix adds the `ship-gate-timing` log for that.)
- **Fix — verdict first, audit comment async:** the verdict is now returned to Jira BEFORE the comment post. Three independent reads (mode + risk cache + live issue) run concurrently (`Promise.all`); two Reviewer reads run concurrently via `Promise.allSettled`. After the verdict is computed: last-run marker + pending record are written concurrently, `ship-gate-timing` is logged, the verdict returns, and ONE fire-and-forget attempt (`void flushPendingAudit(...)`) posts the comment without ever delaying or changing the verdict. Pending record (`audit-pending:<ISSUE>`) is stored BEFORE the verdict returns; decisions that need no comment (allow / warn / off / fail-open) DELETE stale pending records so a stale "block" comment can never land after a ship already passed. The drift trigger is the second delivery layer: it flushes the pending audit for the touched issue BEFORE re-scoring (outside the validator's 25 s budget), so Note / reviewer-approved comments land within the platform queue delay (~3 min); a 'block' comment lands on the NEXT touch of the issue (a refused transition fires no issue event). Dedupe via signature (`audit-last:<ISSUE>`); stale pending (>15 min) is discarded; after 3 failed attempts the record is dropped. Semantics preserved: fail-open on every failure; the ONE narrow fail-CLOSED carve-out (unreadable approval is not an approval) still stands; block errors stay key-only; two-direction links still counted.
- **Live re-test (script in ronde-16 report §7):** PASSED 4 Dec 2026 19:56 WIB — transitions to Done succeeded (Block refused cleanly, Reviewer-approved and Note reached Done), `ship-gate-timing` totalMs 626 ms / 1,316 ms (far below the 25,000 ms limit), SEV-1 incident live −10; BUT the test found a NEW defect — every decision posted the SAME audit comment 2–3x (block 2x, reviewer-approved 2x, note 3x), fixed in round 17; live re-test of the dedupe fix in progress at time of writing (script in ronde-17 report §6).
- **Numbers this round:** tests **207/207** (185 + 22 new: audit 11, validator 8, trigger 3), `npm run validate` PASSED, deployed **v6.1.0** (main HEAD 43a8c1b7, deploy run 47334198596, 21/21 green), MCP live 5/5 post-deploy (SHIP-1 49, what-if 49 → 64, roll-up Unreleased 49). Evidence: `docs/evidence/*-round16.json` (2 files).

### Round 17 — deployed v6.2.0 (4 Dec 2026, deploy run 47341519754)

- **Audit-comment duplicates — root cause measured, 3 layers (found by the round-16 live re-test):** every validator decision posted the SAME audit comment 2–3x (block 2x ±30 s, reviewer-approved 2x ±5 s, note 3x ±6 s) while the Forge log recorded only ONE `ship-gate-decision` per transition — the duplication lived on the async posting path. (1) The round-16 floating flush (`void flushPendingAudit(...)`) froze mid-flight: it usually ran the comment POST (first await) then died BEFORE writing the dedupe marker (`audit-last:<ISSUE>`) and BEFORE deleting the pending record — comment #1 landed with NO dedupe marker and the pending record still present. (2) The drift trigger then flushed that same pending record (its dedupe check found no marker) → comment #2. (3) Each posted comment fired a `commented:issue` re-entry into the trigger; arriving before the previous flush cleared, it posted comment #3. Dedupe-by-signature never got a chance: the marker is written only AFTER a successful post, and the first poster usually died before writing it — systematic, not a rare race.
- **Fix — trigger is the SOLE poster, claim + verify:** the validator NEVER posts again (floating flush deleted entirely; it only stores the pending record + returns the verdict). `flushPendingAudit` now uses CLAIM BY DELETE (pending record deleted BEFORE any post attempt — a later flush reads 'none' → no-op; a failed post re-stores the record with attempts+1 so retries still run) + CLAIM FENCING (after deleting, the flush writes a unique claim marker `audit-claim:<ISSUE>` and re-reads it; only the matching claimId may post — concurrent flushes are decided by the claim, the loser aborts with log `skipped`, reason 'lost-claim'; a claim failure fails OPEN — the post still runs) + POST VERIFICATION + SELF-DELETE (after a successful post, the flush waits a 1.5 s grace, re-reads the dedupe marker, and if the same signature already holds a DIFFERENT commentId, this comment is the duplicate → deleted via REST DELETE, log `ship-audit-comment-duplicate-removed`; a failed DELETE keeps the comment + log `ship-audit-comment-duplicate-remove-failed` — best-effort, never throws, never affects the verdict). Verdict-first / async / fail-open / the narrow fail-CLOSED carve-out / `ship-gate-timing` log untouched; scope still 14.
- **Secondary — TWG score flicker 89↔94:** `assigneeLoadFromGraph` read assigned work through a 50-item window (`twgAll` maxPages=2); a truncated page or an empty page (rate-limit) made the read INCOMPLETE, but the partial count still fed the score — one assignee crossing the >8 open-count line flipped the −5 deduction between reads (89↔94 on SBOX-1, 37↔42 on SBOX-12). Fix: incomplete reads are now SKIPPED (never enter `load`) and assignees with no load entry are gap-filled with the exact JQL count via the existing `assigneeLoadFallback`. Honest limit: a TWG-vs-JQL definitional difference on "open" could still flip a boundary line in theory — data ambiguity, not read-window instability. Stale-runbook (−8) STILL cannot be proven live (no Confluence page older than 90 days exists; the SBOX runbook link 404s — a data limitation, not a code defect).
- **Live re-test of the dedupe fix (script in ronde-17 report §6):** PASSED 4 Dec 2026 20:56 WIB — EXACTLY ONE audit comment per decision (block 1x, reviewer-approved 1x, note 1x), validator timing 995 / 1,262 / 760 ms; BUT the test found TWO new defects — a block comment took 13m08s to land (pending flushed only on issue-change events) and scores still flickered 89↔94 / 37↔42 — both fixed in round 18; live re-test of round 18 in progress at time of writing (script in ronde-18 report §6).
- **Version note:** live is **v6.2.0, NOT v6.1.1** — Forge bumps the MINOR on every deploy, not the patch.
- **Numbers this round:** tests **222/222** (207 + 15 new: audit 8, twg 3, jira 4), `npm run validate` PASSED, deployed **v6.2.0** (main HEAD 619c8f44, deploy run 47341519754, 21/21 green), MCP live 5/5 post-deploy (SHIP-1 49, what-if 49 → 64, roll-up Unreleased 49). Evidence: `docs/evidence/*-round17.json` (2 files).

### Round 18 — deployed v6.3.0 (4 Dec 2026, deploy run 47353623515)

- **Block comment 13m08s late — root cause measured (found by the round-17 live re-test):** a block decision at 13:25:11 UTC (`ship-gate-decision`, totalMs 995, auditPending true) only got its audit comment (commentId 10025) at 13:38:20 UTC — checks at 13:28 and 13:32 found no comment and no `posted` log line. The comment landed right after an unlink event on SHIP-16 (13:38:20, 2 s before the drift recompute at 13:38:22). Mechanism: the ONLY poster was `flushPendingAudit`, called only by the drift trigger — and the drift trigger runs only on issue-change events (`avi:jira:updated:issue`, `commented:issue`, `assigned:issue`, `created/deleted:issuelink`). A REFUSED transition changes no status → no event → the comment hung until some other event touched the issue. Panel loads flushed nothing (panel only calls `getReadiness`/`getReviewerStatus`). Reviewer-approved (4.2 s) and note (3.6 s) landed fast because a SUCCESSFUL transition changes status (event exists). `manifest.yml` had no scheduled trigger at all — no timer.
- **Fix — flush-on-read + five-minute sweeper (no synchronous post before the verdict):** (1) `collectReadiness` (`src/jira.js`) now best-effort `await flushPendingAudit(key, ...)` after computing the score + logging `readiness-computed`, guarded by try/catch, never affecting the score/response; `flushPendingAudit` never throws and no-ops when nothing is pending (1 KVS read). The VALIDATOR never calls `collectReadiness`, so nothing flushes inside its 25 s budget. This is the ≤60 s guarantee: open the panel/Rovo/MCP and the comment lands within seconds. (2) NEW `src/sweeper.js` + `scheduledTrigger` module in `manifest.yml` (`interval: fiveMinute` — the SHORTEST interval Forge offers; there is no 1-minute interval): every 5 min it flushes all registered pending audits from the KVS registry `audit-pending-registry` (one key — KVS has no key listing), written by `savePendingAudit`, cleaned by the sweeper on terminal outcomes (`none`/`posted`/`skipped`/`stale`/`duplicate-removed`); a failed post keeps the entry for the next tick. Max 5 keys/tick (55 s default scheduled-trigger budget); an empty tick is 1 KVS read, silent. Handler returns `{ statusCode: 204 }`; tick summary in log `ship-audit-sweep`. Honest target: the sweeper guarantees ~5 min; the ≤60 s guarantee is held by flush-on-read when the issue is being read (exactly when the comment matters).
- **Score flicker 89↔94 — root cause measured (found by the round-17 live re-test):** each panel load ran 3–4 readiness computations in ~16 s with alternating results — SBOX-1: 89, 94, 89, 94, 89; SBOX-12: 37, 42, 37, 42 (±5 within seconds, ±15 historically). Cause: `src/jira.js` `assigneeLoadFallback` read `r.total` from `GET /rest/api/3/search/jql` — but that endpoint returns NO `total` field (confirmed from 3 independent sources: the enhanced-search response is `{ issues, isLast, nextPageToken }` only; counts need `POST /rest/api/3/search/approximate-count` or paging). So `total: r.json?.total ?? 0` was ALWAYS 0 → the JQL path counted 0 open items for every assignee → never deducted overload. The flip: the panel calls `getReadiness` (with cloudId → TWG load 12 → 89) AND `getReviewerStatus` (calls `collectReadiness(issueKey, {})` WITHOUT cloudId → JQL fallback 0 → 94) in turn per load. Old history explained too: 79 = TWG+SEV (89−10), 84 = JQL+SEV (94−10) — exactly 5 apart. Round 17's gap-fill could not help: it was itself writing the 0.
- **Fix — JQL exact count as the ONLY source of truth:** NEW exported `jqlCount` (`src/jira.js`) — pages `/search/jql` (fields=id, 100/page, follows `nextPageToken` until `isLast`, cap 20 pages with a `capped` flag — a capped count is a lower bound, still correct for the >8 comparison, and the caller logs it). A short page is NOT treated as the last page — only `isLast`/missing token ends the walk. `jqlSearch` now returns `nextPageToken`/`isLast`; the `total` field is DELETED so nothing can read it again. `assigneeLoadFallback` (now exported, `countFn` injectable) counts exactly via `jqlCount`; a failed count skips the assignee + exactly 1 note (never silently 0). The Teamwork Graph load path is DELETED entirely (`assigneeLoadFromGraph`, `DONE_RE`, `Q.assignedWork`) — TWG counts status by NAME (lossy) vs JQL by statusCategory, and is not available on all paths (trigger without user context). TWG still supplies teams/comments/goals (display + context, never scored). `collectReadiness` is JQL-only on every path (panel, reviewer, trigger, Rovo, MCP, dashboard) — repeated computations in one load are identical by construction. `approximate-count` was rejected: the name says approximate — never a scoring input.
- **Deploy — TWO runs:** run 47352213492 FAILED at Lint — the first attempt declared the sweeper as a `trigger` entry with `schedule: { cron: '* * * * *' }` (a wrong assumption, not from the docs): `forge lint` (CLI 16): `trigger should NOT have additional property 'schedule'` + `trigger required properties are 'events, function, key'`. Correction (verified against the official Atlassian docs, 4 Dec 14:18–14:19 UTC): a scheduled trigger is a SEPARATE `scheduledTrigger` module with an `interval` enum (`fiveMinute` | `hour` | `day` | `week`); the handler is an ordinary `(request, context)` function returning `{ statusCode: 204 }`; the return value is ignored; a throw is not retried (wait for the next tick); the trigger starts ~5 min after deploy; duplicate invocations are possible (handled by claim fencing). `scripts/validate-manifest.mjs` now validates the interval enum so this is caught locally before deploy. Run 47353623515 SUCCEEDED 21/21 (Lint green).
- **Version note:** live is **v6.3.0, NOT v6.2.1** — Forge bumps the MINOR on every deploy, not the patch.
- **Numbers this round:** tests **234/234** (222 + 12 net: 9 sweeper new, 1 registry audit, 9 jira new − 3 twg removed − 4 jira old replaced), `npm run validate` PASSED, deployed **v6.3.0** (main HEAD 73d19684, deploy run 47353623515, 21/21 green), MCP live 5/5 post-deploy (SHIP-1 49, what-if 49 → 64, roll-up Unreleased 49). Evidence: `docs/evidence/*-round18.json` (2 files).
- **Live re-test of round 18 (script in ronde-18 report §6):** PASSED 4 Dec 2026 22:03 WIB — (a) block comment landed 26.2 s after the decision, EXACTLY 1 copy per decision; (b) SBOX-1/SBOX-12 scores fully stable across repeated reads (89 and 37 every read); (c) sweeper silent with an empty registry; baselines restored (SHIP-1 49 Backlog).

### Round 19 — deployed v7.1.0 (5 Dec 2026, deploy run 47395172627)

- **Judge round 12: 81/100 NO-GO — 1 point below GO (82+).** Tech 18, Design 16, Impact 17, Innovation 16, Presentation 14; 0 compliance violations. What cost points: reconstructed Jira shell in video v7 (−3 Presentation) + 3 headline features missing from the video (Reviewer Mode, SEV-1 live −10, deduped audit comment) (−2) + stale-runbook −8 unit-tests-only (−1 Presentation, −1 Tech) + Teamwork Graph not demonstrated live. Round 19 closed 2 of the top 3 fixes (live runbook + setup card); video v8 is the remaining one.
- **Fix 1 — configurable runbook SLA + LIVE −8 proof:** `runbookSlaHours` in project config (presets 1 hour / 1 day / 7 days / 30 days / 90 days, default 90 days), selectable in ProjectSettings ("1 hour is the demo-proof setting"); the finding names the age + SLA. Proof PASSED 5 Dec 2026 01:13 WIB — SBOX-33 95 → 87, topFindings exactly 2: `medium: 1 assignee overloaded (>8 open items)` + `medium: Runbook last updated 1 hours ago (SLA 1 hours)`. The honest proof is the DELTA (the epic already carried −5 overload before the runbook went stale). Cleanup done (temp epic SBOX-33 + child SBOX-34 deleted, runbook page trashed, SBOX property removed); baselines re-verified after cleanup (SHIP-1 49, what-if 49 → 64, SBOX-1 89, SBOX-12 37).
- **Fix 2 — Admin Setup Status card + TWG reviewer suggestions:** new `getSetupStatus` resolver + `SetupStatus` component on the settings page — 6 checks (validator ever ran + mode, gate mode, KVS probe, GitHub PAT, MCP tools ready via the same code path as the MCP server, seeder link — honest: not an in-app button, it needs a Jira API token the app does not hold). `suggestReviewers` surfaces the last-90-days commenters first, then open-work assignees (cap 5, display-only, "Who to ask" under the Approve button).
- **Diagnosis chain 19b–19f — three live bugs, each isolated with evidence:** (19b, P0) project-property reads never unwrapped the `{key, value}` wrapper — `validateConfig`/`parseGateMode` saw only the wrapper, so the round-8 property path ("single source of truth readable from every install") NEVER worked; mirrored weights/mode/SLA changed nothing (the KVS path worked, hiding it). Fixed with pure `unwrapEntityProperty` (`src/props.js`), used in the fetch layer and in `getProjectConfig`/`getGateMode`. (19c) MCP `diagnostics` block in `compactReadiness` isolated the next failure (config read fine, `lastUpdatedKnown: false`). (19d) Confluence v1 API returns **410 Gone** for Forge/OAuth (and `read:confluence-content.summary` means "without expansions" — the `?expand=version` the app asked for was never available); the `?expand=version` was dropped. (19e) Confluence **v2 API** + new granular scope `read:page:confluence` → 15 scopes; Forge bumped MAJOR (v6.7.0 → v7.0.0) for the new scope. (19f) v2 names the field `createdAt` (v1: `when`) → `fetchStatus: ok` → proof PASSED. Lesson recorded: one silent skip (rule 10 with no note) hid three layers of failure at once.
- **Deploy chain (six deploys, one per fix):** v6.4.0 (run 47379607836) → v6.5.0 (47382087163) → v6.6.0 (47392040955) → v6.7.0 (47393113320) → v7.0.0 (47394120081) → **v7.1.0 (47395172627, 21/21 green)**. Main HEAD 4791d85 (code PR #75, commit e773adf + zip PR #76).
- **Numbers this round:** tests **267/267** (234 + 33: scoring +6, config +6, reviewer +4, setup +8 NEW, props +4 NEW, actions +1, jira +4), `npm run validate` PASSED (scope 15), deployed **v7.1.0** (main HEAD 4791d85, deploy run 47395172627, 21/21 green), MCP live 5/5 post-deploy (SHIP-1 49, what-if 49 → 64, roll-up Unreleased 49, identity "user", source "twg+jira"). Evidence: `docs/evidence/*-round19.json` (3 files, all v7.1.0).
- **Version note:** live is **v7.1.0, NOT v6.3.1** — Forge bumped MAJOR at v7.0.0 for the new scope, then the minor on every deploy after that.
- **Not yet proven live (honest):** (1) TWG reviewer suggestions rendering in the panel + the `twg-reviewer-suggestions` log line — unit tests cover the logic; needs a real panel load (browser re-test). Related: the round-19 report §7 notes MCP reads ran as identity `app` (source `jira-only`) on some paths since v7.0.0, with TWG failing "Authentication Required" — but the fresh post-deploy verify in this round returned identity `user` / source `twg+jira` on all five tools, so the grant state needs a live panel check to settle (browser re-test: if reviewer suggestions + team display render, the grant is fine; if not, re-authorize / re-consent in Manage apps). The score is unaffected either way (TWG has not scored since round 18). (2) Setup Status card render + its 6 checks on a real settings page (browser re-test). (3) Clean-tenant install dry-run — not done by anyone (brief in the round-19 report §9). (4) Video v7's end card carries the previous release's numbers; v8 (fresh numbers + real Jira pixels) is in preparation.
- **Live re-test of round 19 (browser, pattern of round 18):** panel (reviewer suggestions + Setup card), validator transitions still green, baselines untouched (SHIP-1 49 Backlog; SBOX-1 89, SBOX-12 37). Then video v8 + **re-judge round 13** (new brief, Neon, Temporary chat, no raw YouTube URL).

### Round 20 — deployed v7.2.0 (5 Dec 2026, deploy run 47401908023)

- **Live re-test of round 19 (browser, 5 Dec 01:17–01:37 WIB):** Setup Status 6/6 ✓, a Note transition posted exactly 1 audit comment fast ("2 seconds ago") ✓, baselines restored (SHIP-1 49 Backlog, SBOX-1 89, SBOX-12 37) ✓. BUT "Who to ask" (TWG reviewer suggestions) did NOT render — the panel showed only "team unknown", Connections "No connectors available" even though all TWG scopes were checked in admin (suspected stale 3LO grant after the v7.0.0 major-scope upgrade; re-consent attempted via browser). Two small defects: "Last run [object Object]" + gate-mode lag one change. SBOX-33 is gone from the site — expected (temporary −8-proof epic, deleted at cleanup; proof in the round-19 evidence JSON).
- **Fix 1 — "[object Object]" + gate-mode lag:** `formatGateLastRun` formatter for the Setup card's last-run line + the gate-mode re-check after Save (the card showed the PREVIOUS mode until the next fetch).
- **Fix 2 — governance timeline in-panel + Source label:** NEW `src/govlog.js` (append-only KVS event log, cap 20) rendered inside the panel + the Source label corrected.
- **Determination — "Who to ask" is CONSENT, not a code defect:** the panel only calls `asUser().requestTeamworkGraph` with no asApp fallback, so on a single-user site (Hasan is the only commenter) "no one else to ask" is the honest answer; the panel now says so instead of failing silently. Grant TWG appears recovered: MCP live now reports identity "user" / source "twg+jira" (round 19: "app" / "jira-only") — the browser re-consent is believed to have worked; visual confirmation follows in the round-20 re-test.
- **Numbers this round:** tests **281/281** (267 + 14: govlog 6 NEW, setup +3, gatemode +3, reviewer +2), `npm run validate` PASSED (scope 15), deployed **v7.2.0** (main HEAD b0ae942, deploy run 47401908023, 21/21 green), MCP live 5/5 post-deploy (SHIP-1 49, what-if 49 → 64, identity "user", source "twg+jira"). Evidence: `docs/evidence/*-round20.json` (2 files, both v7.2.0).
- **Live re-test of round 20 (browser, 5 Dec 01:56–02:05 WIB) — MIXED:** GovTimeline renders ✓, Source label fixed ✓, last-run shows the real date ✓, baselines clean (SHIP-1 49, SBOX-1 89, SBOX-12 37) ✓. Gate-mode lag only partly fixed (the card ends up right but still shows stale for a moment after Save). "Who to ask" still does NOT render at all + "team unknown" persists (even though MCP reports identity "user" — the MCP token is not the panel's asUser token, so the grant recovery may be MCP-side only). **REGRESSION (P0): the audit comment is GONE — a Note decision at 01:59 WIB never landed.** Root cause in round 21: the dedupe signature had no time in it.

### Round 21 — deployed v7.3.0 (5 Dec 2026, deploy run 47408973670)

- **Fix 1 — P0 audit comment missing (root cause measured):** `auditSignature` was `key|mode|decision|blockers|approval` — no score, no time. Two identical Note decisions (01:27 + 01:59 WIB, same blocker SBOX-25) shared one signature, so the second was skipped as a "duplicate". Fix: the signature now carries `createdAt`, and the validator uses ONE timestamp for the signature + the record. (The 01:59 comment itself never lands retroactively — that decision is permanently unrecorded; the fix prevents the next one.)
- **Fix 2 — "Who to ask" + "team unknown":** `ReviewerPanel` returned `null` when Reviewer mode was off (the default), so the whole card — including Who-to-ask — never rendered; and the panel could not tell "graph read fine, this person has no team" from "graph failed to read". Fix: a compact off-card when Reviewer is off (title + explanation + the Who-to-ask block, no approve button); `people` now carries `teamsOk` — the panel prints "not in any team" when the read succeeds.
- **Fix 3 — Setup card still showed the PREVIOUS mode right after Save:** the post-Save re-check returned the old mode (fetch/KVS propagation latency). Fix: the just-saved mode is shown at once ("just saved — confirming…") + the re-check repeats (3×1 s) until the fetch agrees, then returns to fetched truth.
- **Numbers this round:** tests **283/283** (281 + 2: audit +2 — dedupe-signature createdAt + identical-decision regression), `npm run validate` PASSED (scope 15), deployed **v7.3.0** (main HEAD c38562d1, deploy run 47408973670, 21/21 green), MCP live 5/5 post-deploy (SHIP-1 49, what-if 49 → 64, SBOX-1 89, SBOX-12 37, identity "user", source "twg+jira"; `people` on SBOX-1 + SBOX-12: `teamsOk: true`, Hasan Asgap, 12 open, teamNames []). Evidence: `docs/evidence/*-round21.json` (4 files) + `docs/evidence/*-round20.json` (2 files, committed with this round).
- **SBOX-12 37↔52 is status, not a defect:** the score follows the issue status (37 In Progress, 52 Done) — seen across re-tests, consistent with the scoring rules.
- **Re-judge round 13 (Neon, after v7.3.0 live + video v8, 5 Dec 03:22–03:27 WIB): 78/100 NO-GO — down from 81.** Tech 16, Design 16, Impact 17, Innovation 14, Presentation 15; 0 compliance violations. Win chances: category 1st 2–4%; MCP bonus 12–18%. Deductions (22.0 pts): stills/local renders/transcribed logs/simulations instead of live Jira screen capture (−3.5 Presentation); concept crowding + exact name collision with 7+ same-named entries (−3.5 Innovation); deterministic math only, read-only MCP tools, zero agentic write-back (−2.5 Innovation); unverified repo claims + docs PR in flight (−2.0 Tech); in-Jira UI obscured by frameless renders (−2.0 Design); no judge-ready install link or clean-tenant walkthrough (−1.5 Impact); SEV-1 + stale-runbook not proven live (−1.5 Impact); checklist-style 11-scene pacing + terminal-only MCP clip (−1.5 Presentation); TWG never demonstrated with real multi-user data (−1.0 Tech); MCP tools not proven via rovo:mcp + a real AI agent client (−1.0 Tech); incomplete "Who to ask" journey (−1.0 Design); feature sprawl, no single unified flow (−1.0 Design). **Two premises REFUTED by the repo: rovo:mcp IS in manifest.yml (lines 137–145, key shipcheck-mcp) — the "0% if rovo:mcp absent" fear does not apply; and the name collision is real (≥4 confirmed public same-named entries — see the rival re-dissection in Round 22).** Round 22 closes the write-back gap (Fix 1) and the docs gap (this PR: README + DEVPOST-FINAL + JUDGES → v7.4.0/299/299, evidence rounds 20 + 21 + 22 committed); video v9 (live-capture assets, 4 chapters) + re-judge round 14 follow.
- **Not yet proven live (honest) — updated by round 22:** (1) round-21 re-test (browser, 5 Dec 02:36–02:41 WIB) — DONE, all three fixes passed: the audit comment landed in 24 s (exactly 1, no duplicates), the Who-to-ask off-card renders on SBOX-1/SBOX-12/SHIP-1, "not in any team" replaces "team unknown", the Setup card shows the new mode right after Save. (2) Clean-tenant install dry-run — still not done by anyone (brief in the round-22 report §9). (3) Video v8 is now PUBLIC: https://youtu.be/DDan8bwMN2Q (3:39, 5 Dec ~03:17 WIB).

### Round 22 — deployed v7.4.0 (5 Dec 2026, deploy run 47427210872)

- **Rival re-dissection (fresh, 5 Dec ~03:35 WIB, GitHub API + Devpost live):** all rivals FROZEN — ShipGuard last commit 22 Nov (13 days), dmholr 31 Oct (35 days), slowwwkiss 27 Nov (8 days), Spec-to-Code 15 Nov (20 days), Gatekeeper 20 Nov (15 days), darendrarp 19 Nov (16 days); Shipcast's repo still not found via GitHub search. Two newly-read Devpost entries: shipcheck-release-readiness-for-jira-teams (published 24 Nov) — rule-based 0–100, blockers rollup, one-click Confluence release notes, optional AI summary, zero-config demo; explicitly NO Rovo, NO MCP, NO TWG; PR/deployment wiring "implemented but not yet connected on a real site"; dashboard only — no enforcement, no Reviewer, no what-if, no write-back. ship-check-m7lfup "Ship-Check" (published 24 Nov) — Rovo agent, 4 checks, go/no-go verdict, one-click "draft release notes"; no validator enforcement, no second-person approval, no MCP, no what-if, no TWG. **Differentiation holds: ShipCheck is the ONLY entry with ALL of enforced fail-closed gating + self-expiring second-person Reviewer + what-if + TWG people context + MCP with a WRITE-BACK tool + live proof on real Jira data.**
- **Fix 1 — write-back MCP tool request-reviewer-approval:** new `src/approvalRequest.js` (KVS record `gate-approval-request:<ISSUE>`, ADF comment with @-mention of the reviewer + score/band + open critical-blocker keys + reason ≤280 chars + "never approves anything by itself"); idempotent (same reviewer + pending → the existing record, no second comment); a different reviewer supersedes (the old one is named in the gov log). `requestReviewerApprovalAction` guards in order — Reviewer Mode must be enabled for the project, the assignee can never be the requested reviewer, no reviewer given → top of the "Who to ask" shortlist excluding assignee + caller, self-requests (single-user site) flagged `selfRequest: true`, never hidden. Errors return `{ error }`, never throw. `getReviewerStatus` returns the pending request; `recordReviewerApproval` resolves it to 'approved' (best-effort, never breaks the approval). The panel renders "Approval requested from X at <time> — awaiting their approval" + GovTimeline kinds `approval-requested` / `approval-request-resolved`. Manifest: new action module `request-reviewer-approval` (function key `requestApprovalAction`), wired into `rovo:agent`, `rovo:mcp` (now 6 tools), `rovo:skill`; no new scopes (write:jira-work + storage:app already held) → minor bump. `skills/shipcheck-readiness/SKILL.md` gained SOP step 7 ("Ask for the second pair of eyes — never approve for them").
- **Fix 2 — structured findings[] in get-readiness:** `compactReadiness` now carries structured `findings[]` ({id, severity, title, detail, url, action}) alongside `topFindings` + exported pure `criticalBlockerKeys(r)` (reads the 'critical-blocker' gate's blockers). Additive only.
- **Fix 22b — `forge lint` rejected the first deploy (run 47425979931):** the real linter (CLI 16) allows actionVerb only CREATE/UPDATE/DELETE/TRIGGER/GET — the new module used POST. Fix: `actionVerb: POST → CREATE` (CREATE fits: the tool creates a pending request record + a comment) + `scripts/validate-manifest.mjs` now enforces the allowlist (the local validator had only checked "is a string"). Code PR #84 → main 9370dfc; zip PR #85 → main 725d7402; deploy run 47427210872 SUCCESS.
- **Numbers this round:** tests **299/299** (283 + 14 new approvalRequest + 2 new actions: criticalBlockerKeys + structured findings), `npm run validate` PASSED (scope 15), frontend build clean (162 modules), deployed **v7.4.0** (main HEAD 725d7402, deploy run 47427210872), MCP live 6/6 post-deploy (SHIP-1 49, what-if 49 → 64, SBOX-1 89, SBOX-12 37, identity "user", source "twg+jira", structured findings 4 entries; the request guard refused with the exact "not enabled" error — Reviewer off for SHIP, no comment posted, no request stored). Evidence: `docs/evidence/*-round22.json` (2 files, committed with this docs PR); the round-20/21 evidence (6 files) + the JUDGES §9 rounds 20–21 narrative + the README/DEVPOST v7.3.0 bumps were already committed by PR #86 (docs round 21, main d021d31) — this PR builds on top of it. Code PR #82 (commit 9f87b69) → main ad0f6235; zip PR #83 → main 0004725.
- **Not yet proven live (honest):** (1) the happy-path `--request` live (needs Reviewer Mode enabled for SBOX + an unassigned epic, e.g. DEMO-99 — parent browser task). (2) Clean-tenant install dry-run — still not done by anyone (brief in the round-22 report §9). (3) TWG multi-user demo — Gmail-alias test accounts (aldyfitry67+test1/2@gmail.com) under investigation; if account creation needs AL's hand it is a pending status, not a task. (4) Video v9 — footage + 4-chapter outline in the round-22 report; the parent spawns the video agent. (5) Re-judge round 14 (new brief, Neon, Temporary chat, no raw YouTube URL; the brief MUST state rovo:mcp IS in manifest.yml lines 137–145).

### Round 23 — deployed v7.5.0 (5 Dec 2026, deploy run 47434614108)

- **Defect (proven live 5 Dec ~04:42–04:46 WIB):** MCP `request-reviewer-approval` refused SBOX-35 twice ("Second-person approval is not enabled for SBOX") though the panel showed Reviewer ON for SBOX (browser-verified: checkbox survived 2 reloads, GovTimeline "Reviewer toggled — 04.36.31 — Reviewer enabled"). The guard itself worked correctly (refused safely, no request stored, no comment posted). The flag lived ONLY in Forge KVS (`gate-reviewer:<PROJECT>`), which is scoped per installation — and the app is installed in two products (Jira + Confluence; deploy.yml installs both), so the MCP server invokes the actions in a different install context than the Jira install where the settings page writes.
- **Diagnosis (proven live post-deploy, 5 Dec ~05:xx WIB):** new additive diagnostic fields `reviewer` + `gateMode` (with source) in get-readiness. MCP reads SBOX-1/SBOX-12/SBOX-35/SHIP-1 as `reviewer: {enabled: false, source: "defaults"}` and `gateMode: {mode: "warn", source: "defaults"}` — while the panel shows Reviewer ON + mode Warn. The value "warn" happens to equal the default, but the SOURCE proves the MCP context's KVS read sees nothing: no KVS value, no property, just defaults. Baselines intact in the same calls: SHIP-1 49, SBOX-1 89, SBOX-12 37, SBOX-35 65. Evidence: `docs/evidence/mcp-live-output-*-round23.json` (4 files).
- **Fix — project-property mirror (the round-8 pattern for config, round-9 for the gate mode):** `src/reviewer.js` gains `REVIEWER_PROPERTY_KEY = 'shipcheck-reviewer'`, `parseReviewerFlag` (object shape + bare boolean, only an explicit true enables), `readReviewerEnabled` (KVS first, property second, off; a broken KVS falls through to the property), and `saveReviewerEnabled` mirrors to the property via injected `opts.putProperty` and reports `mirror: {ok} / {ok:false, error}` (a mirror failure never fails the save). `src/jira.js` gains `fetchReviewerProperty` (GET + unwrap, no cache — a just-flipped toggle must be visible immediately) + `putReviewerProperty` (asUser-only PUT, no asApp fallback — a property write is an admin action and the resolver already verified ADMINISTER_PROJECTS) + a `jiraPut` helper; `collectReadiness` attaches `gateMode` + `reviewer` (with sources) and logs them. `src/actions.js`: `compactReadiness` carries `reviewer` + `gateMode` (additive); the approval guard reads the flag property-aware — the guard itself is UNCHANGED (still fail-CLOSED). `src/index.js`: the `getGateMode` / `getReviewerStatus` / `saveReviewerEnabled` resolvers pass the property fns. `static/shipcheck/src/App.jsx`: the settings page warns when the mirror write failed. No manifest / scope change — the property write rides on `write:jira-work`, already held for audit comments.
- **Negative control (expected, pre-mirror):** the happy-path verifier `--request SBOX-35` on the LIVE v7.5.0 still refuses with the exact "not enabled" error — the property `shipcheck-reviewer` does not exist yet (nothing has saved the toggle since the mirror code deployed), so MCP still falls through to defaults. This is the correct fail-CLOSED behavior, not a regression.
- **One-time migration (browser step, parent):** re-save the SBOX Reviewer toggle on the settings page (click Save with it ON) — the new code writes KVS + property in one save. After that, MCP must read `reviewer: {enabled: true, source: "property"}` and the happy-path `--request SBOX-35` must succeed (ADF comment on SBOX-35 + GovTimeline approval-requested + selfRequest=true). Then delete SBOX-35 + SBOX-36 and verify baselines. Reviewer Mode SBOX stays ON meanwhile (video v9 chapter 3 needs Reviewer-ON footage).
- **Numbers this round:** tests **305/305** (299 + 5 new reviewer: property mirror — parseReviewerFlag, readReviewerEnabled sources, save mirror report + 1 new actions: reviewer + gateMode diagnostic fields), `npm run validate` PASSED (scope 15), frontend build clean (162 modules), deployed **v7.5.0** (main HEAD b856126c, deploy run 47434614108). Code PR #88 (commit c879ada9) → main 7bb7282b, CI run 47433953953 ✅; zip PR #89 (commit fad26cb6, 144 entries, sha256 03980dbc…) → main b856126c, CI run 47434489623 ✅; deploy run 47434614108 SUCCESS.
- **Not yet proven live (honest):** (1) the property mirror write itself (needs the one-time toggle re-save above — the PUT path is code-reviewed + unit-tested, not yet exercised live). (2) The happy-path `--request SBOX-35` success (blocked on (1)). (3) Clean-tenant install dry-run — still not done by anyone (brief in the round-22 report §9). (4) Video v9 — footage + 4-chapter outline in the round-22 report; the parent spawns the video agent. (5) Re-judge round 14 (new brief, Neon, Temporary chat, no raw YouTube URL; the brief MUST state rovo:mcp IS in manifest.yml lines 137–145).

### Round 24 — deployed v7.6.0 (5 Dec 2026, deploy run 47438195295)

- **Defect (verified by parent, 5 Dec ~05:13–05:15 WIB):** v7.5.0 LIVE; the SBOX Reviewer toggle was re-saved via browser (OFF then ON, reload confirmed ON) but the save warned "Warning: The cross-install copy did not save (Project property write failed (Authentication Required).)" on BOTH saves. Parent's MCP probe after: SBOX-1 (89) + SBOX-12 (37) still `reviewer: {enabled:false, source:"defaults"}` — the mirror did not land. KVS stayed ON; guard stayed fail-CLOSED.
- **Diagnosis — root cause:** the error string is the Forge `asUser()` no-usable-user-token throw (in-repo precedent: dev-status 3–4 Dec threw the identical string). Proof: in ONE resolver invocation the asUser GET (ADMINISTER_PROJECTS check) passed but the asUser PUT threw — the user context existed for GETs but the PUT's asUser token exchange failed. asApp writes work (the audit comment has been posted asApp since round 15, proven live in every re-test). Two corrections: (1) round 23's "asUser-only" mistook transport for gate — the gate is the resolver's ADMINISTER_PROJECTS check, which runs BEFORE any write; the write identity is only transport. (2) gateMode/config reading `source:"defaults"` from MCP is EXPECTED, not a second defect — their mirrors are manual admin steps by design (rounds 8–9); only the Reviewer mirror was designed automatic.
- **Fix — `jiraPut` falls back to asApp on throw:** asUser first; asApp fallback ONLY on throw; an HTTP error from asUser (403/404) is a real answer, returned as-is, never retried as the app (round-8 rule). `putReviewerProperty` reports `via` ('user' | 'app'). No manifest / scope change; guard unchanged (fail-CLOSED).
- **Numbers this round:** tests **311/311** (305 + 6 new: jira.test.js +5 jiraPut/putReviewerProperty, reviewer.test.js +1 mirror via), `npm run validate` PASSED (scope 15), frontend build clean, deployed **v7.6.0** (main HEAD 73d576e, deploy run 47438195295). Code PR #91 (commit 90cdcc1) → main 8d83f4f, CI run 47437523825 ✅; zip PR #92 (commit 8256518, 148 entries, sha256 3dccb871…) → main 73d576e, CI run 47438080363 ✅; deploy run 47438195295 SUCCESS.
- **Negative control (expected, pre-mirror):** post-deploy MCP: SHIP-1 49, what-if 49→64, SHIP guard refusal with no comment posted; all four epics still `reviewer: {enabled:false, source:"defaults"}` — the property does not exist yet because no toggle save has run under v7.6.0. Evidence: docs/evidence/mcp-live-output-SHIP-1-round24.json + docs/evidence/mcp-live-output-SBOX-1-round24.json + docs/evidence/mcp-live-output-SBOX-12-round24.json + docs/evidence/mcp-live-output-SBOX-35-round24.json.
- **Not yet proven live (honest):** (1) the mirror write itself (needs the toggle re-save under v7.6.0 — the next browser step; the v7.6.0 re-save is what the round-25 fix is being verified against). (2) The happy-path `--request SBOX-35` success (blocked on (1)). (3) Clean-tenant install dry-run — still not done by anyone (brief in the round-22 report §9). (4) Video v9 — footage + 4-chapter outline in the round-22 report; the parent spawns the video agent. (5) Re-judge round 14 (new brief, Neon, Temporary chat, no raw YouTube URL; the brief MUST state rovo:mcp IS in manifest.yml lines 137–145).

### Round 25 — deployed v7.7.0 (5 Dec 2026, deploy run 47441365630)

- **Defect (verified by parent, 5 Dec ~05:30–05:32 WIB):** v7.6.0 LIVE; the SBOX Reviewer toggle was re-saved via browser (OFF then ON, reload confirmed ON) but the save STILL warned — "Warning: The cross-install copy did not save (Project property write failed (401).)" on BOTH saves. Parent's MCP probe after: SBOX-1 (89) + SBOX-12 (37) still `reviewer: {enabled:false, source:"defaults"}` — the mirror did not land. KVS stayed ON; guard stayed fail-CLOSED.
- **Diagnosis — two paths, one blind spot:** v7.5.0's `jiraPut` (asUser-only) THREW "Authentication Required"; v7.6.0's (asUser first, asApp fallback on throw, HTTP errors final) warned "(401)". Two paths produce that string — (A) asUser returned HTTP 401 (never fell back) or (B) asUser threw → fallback ran → asApp returned HTTP 401 — and the old code dropped the identity on failure, so it could not say which. (B) is likelier (the asUser call is byte-identical in both versions and threw in v7.5.0). Deploy lag ruled out (deploy finished 22:28:07Z, re-save 22:30–22:32Z, warning text changed). The asApp 401, if (B), means the app identity can POST audit comments but cannot PUT a project property — endpoint-specific (a user permission the app token cannot satisfy). Round 26 later proved the mechanism: the PUT needs classic scope `manage:jira-project`, which the manifest never had (see Round 26).
- **Fix — three layers so one re-save tests them all:** (1) `jiraPut` falls back on asUser HTTP 401 as well as on throw (401 is "no usable user token", not a permission decision — the resolver already verified ADMINISTER_PROJECTS via an asUser GET in the same invocation; 403/404 stay final). (2) Failures name the identity — `Project property write failed (401 as app).` (3) The settings page writes the mirror from the browser session via `requestJira` from `@forge/bridge` when the resolver mirror fails; if that fails too, the status shows the one REST call a project admin can run by hand. Guard unchanged (fail-CLOSED). No manifest / scope change.
- **Numbers this round:** tests **314/314** (311 + 3 new: jira.test.js +3 jiraPut 401-fallback + putReviewerProperty identity), `npm run validate` PASSED (scope 15), frontend build clean (162 modules), deployed **v7.7.0** (main HEAD ef69092, deploy run 47441365630). Code PR #93 (commits fb9dd78 + b5fc504, 13 files) → main dcfabe5, CI run 47441073987 ✅; zip PR #94 (commit 313367c, 152 entries, sha256 9acfce3e…) → main ef69092, CI run 47441256263 ✅; deploy run 47441365630 SUCCESS.
- **CI lesson:** PR #93's first CI run FAILED in 27s on the docs-numbers checker — docs still said v7.5.0/305 while live was v7.6.0/311 (the round-24 decision to hold the docs PR made docs stale across the deploy boundary). The v7.6.0 docs sync was folded into PR #93 itself. Lesson: never let docs go stale across a deploy boundary — sync docs in the same PR as the code that follows a deploy.
- **Negative control (expected, pre-mirror):** post-deploy MCP: SHIP-1 49, what-if 49→64, SHIP guard refusal with no comment posted; all four epics still `reviewer: {enabled:false, source:"defaults"}` — the property does not exist yet because no toggle save has run under v7.7.0. Evidence: docs/evidence/mcp-live-output-SHIP-1-round25.json + docs/evidence/mcp-live-output-SBOX-1-round25.json + docs/evidence/mcp-live-output-SBOX-12-round25.json + docs/evidence/mcp-live-output-SBOX-35-round25.json.
- **Not yet proven live (honest):** (1) the mirror write itself (needs the toggle re-save under v7.7.0 — the next browser step; the re-save is what the round-26 fix is being verified against). (2) The happy-path `--request SBOX-35` success (blocked on (1)). (3) Clean-tenant install dry-run — still not done by anyone (brief in the round-22 report §9). (4) Video v9 — footage + 4-chapter outline in the round-22 report; the parent spawns the video agent. (5) Re-judge round 14 (new brief, Neon, Temporary chat, no raw YouTube URL; the brief MUST state rovo:mcp IS in manifest.yml lines 137–145).

### Round 26 — deployed v7.8.0 (5 Dec 2026, deploy run 47445025362)

- **Defect (verified by parent, 5 Dec ~05:58–06:01 WIB):** v7.7.0 LIVE; the SBOX Reviewer toggle was re-saved via browser (OFF then ON, reload confirmed ON) but the save STILL warned — "Warning: The cross-install copy did not save (Project property write failed (401 as app).; browser session: HTTP 401) — MCP/Rovo may still see Reviewer as off." Parent's MCP probe after: SBOX-1 (89) + SBOX-12 (37) still `reviewer: {enabled:false, source:"defaults"}` — the mirror did not land. KVS stayed ON; guard stayed fail-CLOSED.
- **Diagnosis — root cause PROVEN (official Jira REST reference, fetched live 5 Dec ~06:03 WIB):** Set/Delete project property requires classic scope `manage:jira-project` — the manifest never had it (only `read:jira-work` + `write:jira-work`). That explains everything: audit comments pass (only `write:jira-work`), GET property passes (only `read:jira-work`), PUT = 401 "scope does not match" on asUser, asApp, AND the browser session. Atlassian Community precedent confirms the pattern. The manual REST path is NOT needed (would patch once and break on the next toggle save).
- **Fix:** manifest gains `- manage:jira-project` (16 scopes) + an executable assertion in `validate-manifest.mjs` (the build fails if the scope is removed again); NO `src/` changes; guard still fail-CLOSED. Docs sync v7.7.0 folded into the code PR (round-25 lesson).
- **Numbers this round:** tests **314/314** (unchanged — no `src/` changes), `npm run validate` PASSED (scope 16), frontend build clean, deployed **v7.8.0** (main HEAD f14038c, deploy run 47445025362). Code PR #95 (commit 4e449af) → main 5028fcb, CI run 47444358937 ✅; zip PR #96 (commit 1cf2f63, 156 entries, sha256 cdbc7b99d…) → main f14038c, CI run 47444872108 ✅; deploy run 47445025362 SUCCESS. The deploy log PROVES the grant: the Jira install registered all 16 scopes including `- manage:jira-project`; re-consent handled by the pipeline (`--confirm-scopes`).
- **Post-deploy (expected, pre-mirror):** SHIP-1 49, SBOX-1 89, SBOX-12 37, SBOX-35 65 — all baselines intact; all four epics still `reviewer: {enabled:false, source:"defaults"}` — the property does not exist yet because no toggle save has run under v7.8.0. Evidence: `docs/evidence/mcp-live-output-*-round26.json` (4 files).
- **Mirror landed + happy path (parent + browser, 5 Dec ~06:21–06:22 WIB):** the re-save under v7.8.0 landed the mirror with NO warning — MCP reads `reviewer: {enabled:true, source:"property"}` for SBOX-1/SBOX-12/SBOX-35. Happy path PASSED: `--request SBOX-35` → status "requested", reviewer Hasan Asgap, score 65 "At risk", commentId 10036, [verify] PASSED; the ADF comment is confirmed on SBOX-35, BUT the GovTimeline showed no approval-requested event and the panel said "No second-person approval recorded" — the request record + gov event live in MCP's KVS partition (fix round 27). Cleanup: SBOX-35 + SBOX-36 deleted; baselines intact (SHIP-1 49 Backlog, SBOX-1 89, SBOX-12 37, mode Warn, Reviewer ON for SBOX).
- **Not yet proven live (honest):** (1) the GovTimeline/panel visibility of a pending request (fix round 27). (2) Clean-tenant install dry-run — still not done by anyone (brief in the round-22 report §9). (3) Video v9 — footage + 4-chapter outline in the round-22 report; the parent spawns the video agent. (4) Re-judge round 14 (new brief, Neon, Temporary chat, no raw YouTube URL; the brief MUST state rovo:mcp IS in manifest.yml lines 137–145).

### Round 27 — deployed v7.9.0 (5 Dec 2026, deploy run 47449128699)

- **Defect (proven live 5 Dec ~06:27 WIB):** the approval request was proven via the ADF comment on SBOX-35, but the GovTimeline showed NO approval-requested event and the panel said "No second-person approval recorded for this release." Root cause (proven from code + live): NOT an unwritten event — `requestApproval` DOES record the gov event `approval-requested`. The problem is the KVS partition, second artifact (same mechanism as rounds 23–26): MCP writes the record + event in ITS KVS partition, the panel reads another KVS partition and never sees them. Evidence: the Jira comment (shared data) is visible, while the panel's own KVS reads work (mode `warn` from kvs, toggle event 06.21.10 visible). The read paths `getApprovalRequest` + `getGovEvents` are both KVS-only, no fallback. The panel render code was already correct — it just never received the data.
- **Fix:** `requestApproval` mirrors the record to the issue property `shipcheck-approval-request` (best-effort, reported as `mirror`, never fails the request); new `readApprovalRequest` (KVS → property → null); `resolveApprovalRequest` property-aware + mirrors resolve results. `fetch/putApprovalRequestProperty` in `jira.js` (same contract as the flag mirror). NO new scope — Set issue property only needs `write:jira-work` (already held). `synthesizeRequestEvents` in `govlog.js` — the `approval-requested` event is derived from the record when the KVS log lacks it; computed in the response only, never stored. `getGovTimeline` + `getReviewerStatus` (both branches) + `recordReviewerApproval` wired property-aware; the MCP action returns `mirror`; `App.jsx` gains an `eventDetail` case for both request kinds. Guard still fail-CLOSED; the request never approves anything by itself.
- **Numbers this round:** tests **330/330** (314 + 16 new: approvalRequest +9, govlog +4, jira +3), `npm run validate` PASSED (scope 16, 6 MCP tools), frontend build clean, deployed **v7.9.0** (main HEAD 62c4045, deploy run 47449128699). Code PR #97 (commit 275792c8) → main b98471f, CI run 47448808407 ✅; zip PR #98 (commit 27099cf, 161 entries, sha256 2cc47905…) → main 62c4045, CI run 47449016387 ✅; deploy run 47449128699 SUCCESS. Docs sync v7.8.0 folded into the code PR (round-25 lesson); the round-22 evidence file was renamed to `mcp-request-live-round26.json`.
- **Post-deploy MCP verify — PASSED (v7.9.0, deploy run 47449128699):** 6 tools listed; SHIP-1 49 Not ready, structured findings 4 entries (first id open-blockers); what-if 49 → 64; SBOX-1 89 Ready; SBOX-12 37 Not ready; the guard refused `--request` on SHIP-1 ("not enabled", no comment posted); the round-26 mirror intact (SBOX-1/SBOX-12 `reviewer: {enabled:true, source:"property"}`; SHIP-1 `reviewer: {enabled:false, source:"defaults"}` — correct, Reviewer off for SHIP). Evidence: `docs/evidence/mcp-live-output-*-round27.json` + `mcp-whatif-SHIP-5-round27.json`.
- **Happy path + browser verification (parent, 5 Dec ~06:51–06:55 WIB):** `--request SBOX-37` (new disposable epic, child SBOX-38 assigned to Hasan Asgap) → status "requested", reviewer Hasan Asgap, score 65 "At risk", commentId 10037, mirror `{ok:true, via:"user"}`, [verify] PASSED. Browser confirmed all three: the ADF comment with @-mention; GovTimeline "Approval requested — 5/12/2026, 06.51.12 — Requested from Hasan Asgap at score 65"; panel "Approval requested from Hasan Asgap at 5/12/2026, 06.51.12 — awaiting their approval. The request never approves anything by itself." (The old line "No second-person approval recorded for this release." still shows below it — it refers to no COMPLETED approval yet, which is correct.) Cleanup: SBOX-38 deleted first, then SBOX-37; baselines intact (SHIP-1 49 Backlog, SBOX-1 89, SBOX-12 37, mode Warn, Reviewer ON for SBOX). §9a is now fully closed.
- **Not yet proven live (honest):** (1) Clean-tenant install dry-run — still not done by anyone (brief in the round-22 report §9). (2) TWG multi-user demo — see §9d below: CLOSED 5 Dec 2026, 11:42 WIB. (3) Video v9 — footage + 4-chapter outline in the round-22 report; the parent spawns the video agent. (4) Re-judge round 14 (new brief, Neon, Temporary chat, no raw YouTube URL; the brief MUST state rovo:mcp IS in manifest.yml lines 137–145).

### §9d — TWG multi-user demo (closed 5 Dec 2026, 11:42 WIB)

- **Why it exists:** rounds 19–22 proved the TWG people context + reviewer suggestions only by unit tests and single-user live reads (Hasan alone, `teamNames: []`). The judge's Tech bar needs real multi-user pixels: a second person who is not the caller, a team that actually contains the people, and a request that is genuinely not a self-request.
- **The two sites are different orgs (proven 5 Dec 10:43–10:54 WIB, admin.atlassian.com org switcher):** the demo site `aldyfitry67.atlassian.net` lives in org "aldyfitry67" (ID `691713d1-db3c-45ef-a139-4e1f1da336b3`); the clean-test site `shipcheck-clean-test.atlassian.net` lives in org "shipcheck-clean-test" (ID `85aa360c-28c0-4308-8ade-8bd102597c7d`). Hasan Asgap is the sole organization admin in the demo org. The 07:17 WIB invites went to the clean-site org only and do not cover the demo site — new invites from the demo org were sent 10:53 WIB.
- **Test accounts (honest — test accounts, not real colleagues):** `aldyfitry67+test1@gmail.com` ("Test User 1") and `aldyfitry67+test2@gmail.com` ("Test User 2") — Gmail +alias addresses under AL's own email, accepted by Atlassian as distinct accounts; email + password sign-in (never Google); invited from the demo org with product role Jira (Standard) User + group `jira-users-aldyfitry67`, Jira only, no admin access. Invite emails arrived 10:53 WIB (messages `1a24455cb2f2ec1f` / `1a24455cadf43bf7`). One process note: Atlassian caps passwords at 100 characters — an agent-generated password longer than that was rejected twice before AL stored a working one in the Secure Vault. Account passwords live only in the Secure Vault, never in chat, files, or logs.
- **Team "ShipCheck Demo" (3 members, verified):** Hasan Asgap + Test User 1 + Test User 2. URL: https://home.atlassian.com/o/691713d1-db3c-45ef-a139-4e1f1da336b3/people/team/c8f3e622-f0f9-4ceb-9ef3-c7913445c350
- **Disposable epic SBOX-39 "Demo epic for ShipCheck video (disposable)":** child SBOX-40 assigned to Test User 1, SBOX-41 assigned to Test User 2, both Task / To Do.
- **Panel verified (browser, 5 Dec 10:55–11:29 WIB):** score 65/100 "At risk"; "2/2 child issues open", "0 open blockers", "0 open PRs", "0 linked pages"; findings HIGH open-children (SBOX-41, SBOX-40), MEDIUM no-decision-page, MEDIUM overload "Hasan Asgap: 13 open". "Who holds the open work": Hasan Asgap 13, Test User 2 1, Test User 1 1 — all tagged with the ShipCheck Demo team.
- **"Who to ask" cross-verified:** viewed as Test User 2 it shows Test User 1; viewed as Test User 1 it shows Test User 2. The text "No one else to ask" does NOT appear; the viewer never appears in their own list. (Before the request, the approval section correctly read "No second-person approval recorded for this release." / "No critical blockers open — no approval needed to ship.")
- **MCP verified (parent, 5 Dec ~11:29–11:33 WIB; probe `mcp-client/probe-sbox39-9d.mjs`):** get-readiness SBOX-39 → identity "user", source "twg+jira", score 65 "At risk"; `people[]` = 3 entries, all `teamsOk: true` + `teamNames: ["ShipCheck Demo"]` — Hasan Asgap `712020:57b019ab-cc40-4b02-9979-5e3844a8126a` (13 open), Test User 2 `712020:199a6460-be51-42ad-a7b9-d304b3bdba22` (1 open), Test User 1 `712020:8a552c05-abc6-4c48-b74f-2f11fc1a7273` (1 open); `reviewer: {enabled:true, source:"property"}`.
- **Approval request to a genuinely second person (MCP, same session; `mcp-client/request-sbox39-9d.mjs`):** `request-reviewer-approval` SBOX-39 → Test User 1: status "requested", commentId 10038, `selfRequest: false`, mirror `{ok:true, via:"user"}`. Evidence: `docs/evidence/mcp-request-live-9d.json` (deploy run 47449128699, v7.9.0; run at 2026-12-05T04:30:53.892Z = 11:30:53 WIB).
- **GovTimeline + panel post-request verified (browser, 5 Dec 11:31–11:42 WIB):** GovTimeline "Gate history — SBOX-39" top entry: "Approval requested — 5/12/2026, 11.30.54 — Requested from Test User 1 at score 65". Panel "Second-person approval — SBOX-39": "Approval requested from Test User 1 at 5/12/2026, 11.30.54 — awaiting their approval." The panel also shows score 65/100 + "Needs second-person approval". This is the round-27 mirror fix (issue property) proving itself for a second user who is not the caller.
- **Cleanup (same browser session):** SBOX-40 deleted, SBOX-41 deleted, SBOX-39 deleted last (child list empty first). Verification: JQL `key = SBOX-39` → "There are no work items here yet". Baselines intact, verified in UI and by MCP (`mcp-verify-round27.mjs --baselines-only`, PASSED): SHIP-1 49 Backlog, SBOX-1 89 (children SBOX-2–SBOX-11 intact), SBOX-12 37 (children SBOX-13–SBOX-24 intact, blocker SBOX-25 still open); the SHIP-1 request guard still refuses with "not enabled" and posts no comment.
- **What is deliberately NOT claimed:** the test users are not colleagues, not a real team, and not evidence of adoption — they exist only to prove the multi-user read path with real second people. The PDF evidence export failed twice (browser broker "Unavailable"), so the panel proof is text quotes + tab screenshots, not a committed PDF. TWG multi-user reads do NOT work on the clean-test site (org permission — §9c), so this proof is demo-site only. The test accounts + team "ShipCheck Demo" stay in place until the Devpost submit (3/10 Free seats, $0) in case re-judge round 14 needs the proof re-run; delete after submit if desired.
- **Evidence files:** `docs/evidence/mcp-live-output-SBOX-39-9d.json` (get-readiness: people[] 3, teamNames, score 65) + `docs/evidence/mcp-request-live-9d.json` (the --request response). The probe scripts live in the local `mcp-client/` workspace (`probe-sbox39-9d.mjs`, `request-sbox39-9d.mjs`) — that directory is not committed (it holds the MCP OAuth tokens), so the scripts are named here, not in the repo.

### Round 28 — §9d docs + seeder site input + Setup tool count (deployed v8.2.0, 5 Dec 2026, deploy run 47542228372)

- **§9d documentation (this round):** the multi-user demo above is now written into JUDGES.md (§9d) and DEVPOST-FINAL.md (Field 5 + Verification table), with both evidence JSONs committed. No code change for this part; no version bump; nothing to deploy.
- **28a — seeder site input:** `.github/workflows/seed-demo.yml` gains a `site` workflow input (default `https://aldyfitry67.atlassian.net`, the demo site) and passes it as `JIRA_SITE` instead of the hardcoded demo URL. A `Validate site input` step refuses anything that is not `https://*.atlassian.net` before any API call. The SHIP refusal is unchanged. Pass `https://shipcheck-clean-test.atlassian.net` + `dry_run=true` first, then `dry_run=false`, to seed the clean site (the seeder creates the SBOX project if it does not exist yet). Validated: YAML parses; `node scripts/seed-demo.mjs --dry-run` runs clean with the clean-site URL as JIRA_SITE (prints the planned calls, sends nothing). Not yet run as a real dispatch — the first clean-site dry-run dispatch is still to do.
- **28b — Setup card tool count (root cause found):** the Admin Setup Status card said "5 tools answer" while the app has 6 MCP tools. Root cause: `MCP_TOOL_COUNT` in `src/setup.js` is a hardcoded constant set to 5 in fix round 19, before round 22 shipped the sixth tool (`request-reviewer-approval`). The manifest already declares all six (get-readiness, list-blockers, list-missing-context, simulate-what-if, get-release-readiness, request-reviewer-approval) and `npm run validate` already counts 6 — only the card's constant was stale. Fix: constant 5 → 6 with a comment naming the six tools, plus a pin assertion in `src/setup.test.js` (inside an existing test, so the suite stays 330/330) so a seventh tool cannot silently drift the card again. The fix is committed but NOT deployed: live v7.9.0 still shows "5 tools answer" until the next deploy — verify on a real settings page after that deploy.
- **Numbers this round:** tests **330/330** (unchanged count — the pin is an assertion inside an existing test), `npm run validate` PASSED (scope 16, 6 MCP tools), YAML valid, seeder dry-run clean. No version bump, no deploy in this round (docs + workflow + one constant).
- **Deploy (5 Dec 23:29 WIB, after this round was written):** deploy package rebuilt from main 5dc2909 (commit 0396beb) and deployed — **v8.2.0** (deploy run 47542228372 SUCCESS, `forge lint` clean). Docs sync to v8.2.0/0396beb/47542228372 in the same cycle (checker `check-docs-numbers.mjs` PASSED).
- **Post-deploy MCP verify — PASSED (v8.2.0, deploy run 47542228372):** 6 tools listed; SHIP-1 49 Not ready, structured findings 4 entries (first id open-blockers); what-if 49 → 64; SBOX-1 89 Ready; SBOX-12 37 Not ready; the guard refused `--request` on SHIP-1 ("not enabled", no comment posted); the round-26 mirror intact (SBOX-1/SBOX-12 `reviewer: {enabled:true, source:"property"}`). Evidence: `docs/evidence/mcp-live-output-*-round28.json` + `mcp-whatif-SHIP-5-round28.json`; verifier `mcp-client/mcp-verify-round28.mjs`.
- **Not yet proven live (honest):** (1) the Setup card reading "6 tools answer" on a real settings page (needs the next deploy + browser re-test). (2) The seeder dispatch against the clean site (dry-run first, then live — §9c follow-up). (3) Video v9 — footage + 4-chapter outline in the round-22 report; the parent spawns the video agent. (4) Re-judge round 14 (new brief, Neon, Temporary chat, no raw YouTube URL; the brief MUST state rovo:mcp IS in manifest.yml lines 137–145).

### Round 29 — What-If cut executable + validator summary + 7th MCP tool (6 Dec 2026, deploy pending)

- **What-If cut executable (the round-14 judge's #1 recoverable fix: the cut was "purely simulated without a write action").** New module `src/cut.js`: `planCut` (pure) + `executeCut` (guarded orchestration) + `cutCommentAdf` (key-only audit comment). The cut moves an epic's OPEN in-scope children to a fixVersion (created when missing — "1.0" on a version-less project) and re-scores live. Guards: dryRun defaults to true (preview only, writes nothing); confirm must be true to execute; only open in-scope children of the given epic can be cut (unknown/done keys are an error, never silently skipped). `restore:true` is the exact inverse (removes the target version, keeping any other versions) so a demo cut can be undone. The release-scope rule lives in `src/versions.js` (`childInScope` / `scopeChildren`): a child is in scope iff it has no fixVersions or one intersects the epic's — `collectReadiness` (src/jira.js) now scopes children, reports deferred children in `input.deferredChildren` + notes, and scores only in-scope children. On data with no versions at all (every demo epic today) the rule changes nothing — verified live: SHIP-1 still 49, SBOX-1 still 89 before the cut. New Jira helpers in src/jira.js: `jiraPost` (asUser-first / 401-or-throw-fallback-to-asApp, same rule as jiraPut), `listProjectVersions`, `createProjectVersion` (resolves the numeric projectId first — POST /rest/api/3/version takes an id, not a key), `setIssueFixVersions` (PUT fixVersions by id, union with the child's existing versions on cut). The preview's after-score is `simulateWhatIf` resolveChildren on the live read — exact under the scope rule — and the execute step re-reads live and reports any mismatch (Jira search can lag a PUT by seconds). Live prediction already proven by the round-30 simulation: SBOX-1 89 → 95, delta +6 (evidence `docs/evidence/mcp-whatif-sbox1-cut-round30.json`).
- **7th MCP tool.** Manifest: new action `cut-open-children-to-version` (function `cutChildrenAction`, handler `actions.cutChildrenToVersionAction`, actionVerb UPDATE) wired into `rovo:agent`, `rovo:mcp` (now 7 tools) and `rovo:skill`; no new scopes (write:jira-work for the fixVersion PUTs + manage:jira-project for the version create are already held). `src/actions.js` gains `cutChildrenToVersionAction` + pure `cutResponse` mapper. `skills/shipcheck-readiness/SKILL.md` gains the tool + SOP step 8 (guarded two-step: dry-run preview first, execute only after the human confirms, re-score to verify). `MCP_TOOL_COUNT` in src/setup.js 6 → 7 with the pin in setup.test.js — the Admin Setup Status card will read "7 tools answer" after this deploy (the round-28 stale-5 lesson).
- **Panel cut (Custom UI).** `static/shipcheck/src/App.jsx` gains `CutPanel` (live panel only — demo data has no Jira to write to): target-version input, "Preview cut" (dry run), "Execute cut" (needs a project admin — `ADMINISTER_PROJECTS`, enforced server-side in the new `previewCutChildren` / `cutChildrenToVersion` resolvers in src/index.js), deferred-children list with per-version "Preview restore" / "Execute restore", and a result line that says when the live re-read does not match the preview yet. The panel refreshes (loadLive) after an execute.
- **Validator summary (round-14 judge's Design fix).** `src/validator.js`: new pure `formatBlockError(keys, summaries)` + `decideShipGate` gains an optional `summaries` map. The round-12 key-only rule stands by default (a cached summary is NEVER used — the cache is shared across viewers). The exception is narrow and permission-checked: the handler re-reads each blocked key AS THE TRANSITIONING USER (`readBlockerSummariesAsUser`, one GET per key in parallel) and only a summary that read SUCCEEDED — i.e. the user is allowed to see that blocker — is added to the error ("SHIP-5: Payment provider sandbox down"). A key the user may not see stays key-only; a failure leaves the key-only error in place. The 6 Dec live refusal was key-only because no asUser read existed yet; the v10 re-record shows which form the error takes live. The panel also gains the validator-not-attached banner: when the GovTimeline has never run and mode is not off, the panel now warns the admin to attach the validator (Project settings → Workflows → Done transition → Validators → "ShipCheck ship gate" → Publish) instead of the quiet "has never run yet" line.
- **SEV-1 evidence committed.** `docs/evidence/validator-live-block-20261206.json` — the 6 Dec 21:52–21:53 WIB double refusal (Block mode, SHIP-1 → Done refused twice, error key-only, markers "Validator last ran 6/12/2026, 21.53.45" + panel "21.52.29", audit comment on SHIP-1, mode back to warn, baseline intact), from FIX-RONDE14 §10. This closes the round-14 "no SEV-1 live evidence in video/repo" deduction for the repo side; the video side still needs the v10 re-record.
- **SEV-1 re-proof on v8.3.0.** `docs/evidence/validator-live-block-20261207.json` — 7 Dec 00:35:57 WIB single refusal (Block mode, SHIP-1 → Done refused once, error now carries the blocker summary 'SHIP-5: Payment provider sandbox down' — the round-29 asUser fix proven live, marker 'Validator last ran 7/12/2026, 00.35.57', mode back to warn, baseline intact). This closes the round-15 deduction that the committed SEV-1 evidence predated the round-29 asUser fix.
- **Docs sync (this round).** DEVPOST-FINAL.md: Field 10 v7 → v9 (https://youtu.be/Far7POpOAdc, 3:09, with the honest limits the round-14 judge named — static cards 01:10–03:08, SEV-1 replay, Indonesian line at 01:56 — and v10 in preparation); Field 5 + Field 8 tools 6 → 7 (five reads + two guarded writes) with the cut tool documented; Field 7 gains the clean-site note (1d: shipcheck-clean-test.atlassian.net, Premium trial Jira ~4 Jan 2027 / Confluence ~5 Jan 2027, Free after, TWG multi-user + demo-bound MCP token do not work there) and the cut dry-run step (3b: SBOX-1 preview 89 → 95, nothing written; executed cut + restore evidenced in `docs/evidence/mcp-cut-live-round33.json`). README.md: tool count 6 → 7 (lines 110, 130). Deploy-pinned numbers (330/330, v8.2.0, HEAD 0396beb, run 47542228372) are deliberately NOT bumped in this PR — `scripts/check-docs-numbers.mjs` measures at the DEPLOYED head, and the deploy follows the merge; the post-deploy docs step bumps them to 351/351 + the new version/head/run.
- **Repo hygiene (this round).** `shipcheck-deploy-package.zip` deleted from the repo root; `.github/workflows/deploy.yml` no longer unzips it (uses the checkout directly); `LANGKAH-DEPLOY.md` updated to match. The zip was a snapshot of the repo the deploy workflow unpacked into `app/`; the checkout is the same content without the committed binary.
- **Numbers this round:** tests **351/351** (330 + 21 new: `src/cut.test.js` 13 — plan validation, dry-run/confirm gates, full execute with stubs incl. the 89 → 95 engine check on a realistic fake, partial-failure honesty; `src/versions.test.js` +3 release-scope rule; `src/validator.test.js` +4 formatBlockError + summaries + 2 handler cases; `src/actions.test.js` +1 cutResponse), `npm run validate` PASSED (scope 16, 7 MCP tools), frontend build clean (vite, 162 modules). `src/cut.test.js` was added to the `npm test` file list in package.json — the explicit list had silently excluded it at first (338 counted, not 351).
- **Not yet proven live (honest):** (1) Video v10 (live Jira footage replacing the static cards, re-recorded SEV-1 refusal, Inspector session, executed cut). (2) Re-judge round 15 (parent runs it after round 33).
- **Proven live after this round (6 Dec 23:02 WIB):** post-deploy MCP round 33 **PASSED** under v8.3.0 (deploy run 47669643595, HEAD 3145aab) — **7/7 tools** listed and called live (incl. `cut-open-children-to-version`), baselines SHIP-1 49 / SBOX-1 89 / SBOX-12 37, what-if SHIP-5 49 → 64, request guard refuses SHIP-1; the cut executed live on SBOX-1 **89 → 95** (dry-run preview 95, version "1.0" created, SBOX-11/SBOX-10/SBOX-9 moved, re-read 95 on attempt 1) + restore → **89** (re-read 89 on attempt 1; post-restore roll-up shows only Unreleased, SBOX-1 89, no versioned epics). Verifier `mcp-client/mcp-verify-round33.mjs` (new — not a reuse of round 32); evidence `docs/evidence/mcp-cut-live-round33.json` + 8 more `mcp-*-round33.json` files. The Field 7 step 3b + Field 5 references to that file are now live, not forward-looking. MCP Inspector session also
proven live the same night (6 Dec ~23:07 WIB, evidence
`docs/evidence/mcp-host-20261206.md`): official Inspector CLI, 7 tools
listed, "Is SHIP-1 ready to ship?" → 49 Not ready, "What if we resolve
SHIP-5?" → 49 → 64, request-reviewer-approval on SBOX-1 → status
requested, commentId 10075 (first call fail-closed "No one to ask",
second with Test User 1's accountId). Web UI served HTTP 200 at
localhost:6274; interactive UI clicks were not driven (no live browser
in that session).

### Round 35 — Post-deploy MCP verify, ronde 12 (7 Dec 2026)

- **Deploy v8.5.0 (7 Dec 2026, run 47711705511, HEAD 88da28e, `forge lint` clean).** Ronde 12 features live: incident cluster (2+ SEV-1/2 on one component/label, −5 once, `readiness.incidents`) + runbook rollback-section check; TWG people context (`Q.assignedWork` + `openReleaseWorkFromGraph`, `people[]` carries `openReleaseKeys` + `releaseWorkOk`, display-only, scoring untouched); per-source coverage map (`src/coverage.js`, 5 rows: Jira/Confluence/Bitbucket/GitHub/Teamwork Graph, read/empty/not-permitted/unsupported/unknown); 8th MCP tool `create-refinement-subtask` (dry-run default, execute only dryRun:false + confirm:true; score can DROP — a blocker sub-task under an epic is a new open child, preview warns, execute re-reads live and reports real `afterScore`).
- **MCP round 35 — PASSED (v8.5.0):** 8/8 tools listed and called live; SHIP-1 49 Not ready (4 structured findings); what-if 49 → 64; SBOX-1 89 Ready; SBOX-12 37 Not ready; guard refuses `--request` on SHIP-1; cut preview dry-run 89 → 95; subtask preview dry-run (sub-tasks for SBOX-9/10/…, no write); coverage live 5 rows (`jira:read, confluence:read, bitbucket:empty, github:read, teamwork-graph:read`); peopleStatus live on SBOX-1 (attempted=true, ok=true, Hasan Asgap, team ["ShipCheck Demo"], open [SBOX-9, SBOX-10, SBOX-11], releaseWorkOk=true); SHIP-1 peopleStatus attempted=false ok=false (honest — no graph read tried for SHIP-1); list-blockers incidents [] openIncidentCount 0. Evidence `docs/evidence/mcp-*-round35.json` (10 files); verifier `mcp-client/mcp-verify-round35.mjs`.
- **Numbers this round:** tests **420/420** (353 + 67 new: incident 16, people 6, coverage 21, subtask 24); `npm run validate` PASSED (8 actions, 16 scopes); vite build clean. Docs sync in this PR: README + DEVPOST-FINAL to 420/420, v8.5.0, HEAD 88da28e, run 47711705511; Previous deployed v8.4.0 / c9738f5 / 47709106342; checker `check-docs-numbers.mjs` PASSED (353 + v8.3.0 moved into the previous lists; v8.4.0 stays out).
- **Not yet proven live (honest):** the SEV-1 audit comment 00:35:57 via a fresh load of the SHIP-1 page (needs a live browser — parent). TWG clean-site (P0-5) unchanged by design — framing belongs to the parent.
- **Re-judge:** parent decides (Neon/Argon only). Submit stays 18 Dec (parent decision).

### Round 36 — Independent MCP re-verify, ronde 12 (7 Dec 2026)

- **Independent re-run of the round-35 verifier (fresh token, SDK in /tmp):** [verify] PASSED — 8/8 tools live on v8.5.0 (deploy run 47711705511), SHIP-1 49, what-if 49 → 64, SBOX-1 81, SBOX-12 37, --request guard refuses SHIP-1, cut preview dry-run 81 → 95, subtask preview dry-run. Evidence `docs/evidence/mcp-*-round36.json` (10 files); verifier `mcp-client/mcp-verify-round36.mjs`.
- **SBOX-1 moved 89 → 81 by the calendar, not the code:** due-soon deduction, fixed −8 within 3 days of the 2026-12-10 due date (`src/scoring.js` dueSoonDays 3, dueSoon 8); all other findings identical; stable at 81 until 10 Dec. Judge brief baselines + evidence refs updated to round 36; clean-site 89 reading (separate site, 6 Dec) untouched.
- **Docs lag the round:** DEVPOST-FINAL.md still said "seven tools" (Field 5, Field 7 step 0), "five reads + two guarded writes" (Field 8), Field 10 linked v9 while v10 is the current Public video, and the Field 7 step 3b cut expectation (89 → 95) no longer matched the live SBOX-1 baseline. Fix round 13 closes all of it (below).

### Fix round 13 — sweep saingan 8 Des 2026: Setup card "7 tools" + docs sync ke ronde 36 (8 Dec 2026)

- **Rival sweep (8 Dec, live — GitHub API + Devpost):** every lane rival still frozen — ShipGuard 22 Nov, darendrarp ShipCheck 19 Nov, slowwwkiss 27 Nov, Gatekeeper 20 Nov, SentinelForge 24 Nov, ACME 25 Nov, AssureLoop 2 Dec (docs-only), Spec-to-Code 15 Nov, Ship Check (dmholr) 31 Oct. **NEW: ShipGate published on Devpost 5 Dec 2026** (https://devpost.com/software/shipgate-0vdmr5) — Release Readiness Radar, TWG Explorer, DORA Gate Simulator, 5 MCP tools, and a one-click in-app Seed Demo Release Train (creates 3 real Jira issues + 2 Confluence pages). Its repo was NOT identified (two small homonym repos, ryan930704/shipgate single commit 3 Dec with 4 MCP tools + ORB v2.4.0 seeder, xthethemit/shipgate 2 commits 5 Dec — neither matches the Devpost's v2.14.0 train), so its claims are unverifiable from code — same pattern as Shipcast. Watch item: if its repo surfaces before 22 Dec, re-bedah. The one concrete gap vs ShipCheck: ShipGate seeds demo data in-app with one click; ShipCheck's seeder is a GitHub Actions dispatch needing a Jira API token the app does not hold (`src/setup.js` — honest by design). An in-app seeder is NOT built in this round: issue creation is covered by the held `write:jira-work` scope, but Confluence page creation would need a new scope (major version bump) and the feature needs its own deploy + browser verification round. Flagged to the parent as the next round to schedule, not silently skipped.
- **Code fix — the Setup card lied live:** `MCP_TOOL_COUNT` in `src/setup.js` was still 7 after ronde 12 shipped the 8th MCP tool (`create-refinement-subtask`), so the deployed v8.5.0 Admin Setup Status card printed "7 tools answer" while the app exposes 8. Same drift class round 28 caught at 5 → 6; the pin in `src/setup.test.js` was self-consistent (7 pinned, 7 asserted) and could not catch it. Fix: constant 7 → 8, pin 7 → 8, plus a NEW manifest-derived test that parses `manifest.yml` and asserts the count equals the tools declared under `rovo:mcp` (and names all eight) — the manifest is the source of truth, so the next tool cannot drift the card again. The fix is committed but NOT deployed: live v8.5.0 still shows "7 tools answer" until the next deploy — verify on a real settings page after that deploy.
- **Docs sync (this round).** README.md: tool count 7 → 8 (line 110) + the 8th tool described. DEVPOST-FINAL.md: header Status 8 Dec 2026 + main HEAD 9ecd9ed (docs-only, not deployed); Field 5 seven → eight tools + 8th tool, SBOX-1 81 note; Field 6 "5 rovo:action functions" → 8; Field 7 step 0 seven → eight, step 3b cut expectation 89 → 95 → **81 → 95** (live round-36 dry-run, evidence `docs/evidence/mcp-cut-preview-round36.json`); Field 8 "five reads + two guarded writes" → three + `create-refinement-subtask` documented (rounds 35 + 36 evidence); Field 10 v9 → **v10** (Public https://youtu.be/f0OnC0LuEn8, 2:24, sha256 0262dff5…) with the honest era note (v10 pins v8.3.0/351/351/7 tools + SBOX-1 89-era footage; live is v8.5.0/420/420/8 tools, SBOX-1 81) and v11-rev flagged NOT uploaded — its end card pins v8.4.0/353/353/7 tools, stale vs live, needs an end-card re-cut before upload; Field 11 video row v7 → v10 + round 36 appended to the MCP row. `scripts/check-docs-numbers.mjs` gains the tool-count tripwire (fails on "seven tools" / "five reads + two", requires "eight tools") — the round-13 failure mode was real: the checker PASSED while both docs said seven tools.
- **Numbers this round:** tests **421/421** (420 + 1 new: manifest-derived tool-count test), `npm run validate` PASSED (8 actions, 16 scopes; frontend built first — `static/shipcheck/build` is not committed), vite build clean, checker `check-docs-numbers.mjs` PASSED.
- **Not yet proven live (honest):** (1) the Setup card reading "8 tools answer" on a real settings page (needs the next deploy + browser re-test); (2) v11-rev end-card re-cut + upload (parent/browser); (3) re-judge ronde 14; (4) clean-tenant dry run; (5) final Devpost submit (target 18 Dec).

### Ronde 13 — deploy v9.0.0 + MCP round 36 (10 Dec 2026)

- **Rival sweep ronde 14 (10 Dec, live — GitHub API + Devpost):** ShipGate-0vdmr5 UNCHANGED since 8 Dec (published 5 Dec, 4 screenshots + video GHxYLphW5eM, no repo link). Shipcast UNCHANGED (static since 25 Nov). **NEW second ShipGate** ("ShipGate — Context-Aware Release Confidence Engine", published 1 Dec, video NSRqouGvK74), repo `oneguo-boop/codegeist-shipgate` VERIFIED via its Devpost-linked README (HEAD 224a8e82, 4 Dec, frozen 6 days): 6 pillars 0–100, counterfactual what-if simulator "Path to SHIP" (mirrors our what-if 49 → 64), 6 MCP tools, audit trail, named policy presets, browser playground, 29 Vitest tests. Threat HIGH, co-#1 with ShipGate-0vdmr5. ScopeGuard AI newly catalogued (24 Nov, 7 guardrails, 4 MCP tools + SKILL.md, repo not attributable). ShipGuard repo FROZEN 18 days (HEAD 389c601f, 22 Nov). MedTrace IQ (MedTech lane) and ContextGraph Guard (PR/Bitbucket lane) LOW for category. No new entries published 8–10 Dec found (gallery unpublished, search may lag — re-monitor before 18 Dec). Full report `~/workspace/goals/codegeist-2026-forge-app/hidden_files/SWEEP-RONDE14-20261210.md`.
- **Gap verifications (code reads, 10 Dec):** (1) governance audit trail CLOSED — exists and is surfaced (`src/govlog.js` append-only KVS event log, max 20 events, 7 kinds; `getGovTimeline` resolver; `GovTimeline` panel component in App.jsx:1245–1331, rendered at 1575). (2) SEV-1 collision is a score deduction, not a hard block (`src/scoring.js` rule 9/9b: incidentSevEach 10 per colliding open SEV-1/2, incidentCluster 5 once for 2+ on one component; hard gate is only `critical-blocker`) — deliberate design, not changed. (3) One-click remediation partially covered by `create-refinement-subtask` (8th MCP tool); runbook-stub generation NOT built (new feature needing code + tests + deploy + re-judge, too risky before 18 Dec). (4) Named policy presets are UX only; PolicyConfig per-project (6 weights + 2 bands, dashboard UI, round 4) already exists. (5) Visual KPI/charts is H-2 polish (21 Dec). (6) Marketplace listing needs a parent decision; not required for the MCP bonus.
- **Deploy v9.0.0 (10 Dec 2026, run 48369527824, HEAD 5943f6e, `forge lint` clean).** PR #117 MERGED (squash, merge commit 5943f6e): blast radius grouped by component (display-only, from the scorer's own colliding incidents) in the panel + MCP get-readiness, and one-click Confluence Go/No-Go report publish (new scope `write:page:confluence`, 17 scopes; upgrade applied via `--confirm-scopes` at deploy; panel button + `publishGoNoGoReport` resolver; report lands in the space of the first linked Confluence page; live Publish test still needs a browser check). Pre-merge: branch tests 431/431 (PR #117 forked before PR #116); deployed count is **432/432** (PR #116 added 1 manifest-derived tool-count test to `src/setup.test.js`: 11 → 12; blastradius 5 new, report 6 new).
- **MCP round 36 — PASSED (v9.0.0):** 8/8 tools listed and called live; SHIP-1 49 Not ready (4 structured findings); what-if 49 → 64; SBOX-1 81 Ready; SBOX-12 37 Not ready; guard refuses `--request` on SHIP-1; cut preview dry-run 81 → 95; subtask preview dry-run; coverage live 5 rows (`jira:read, confluence:read, bitbucket:empty, github:read, teamwork-graph:unknown`); peopleStatus live on SBOX-1 (attempted=true, ok=true, Hasan Asgap, team ["ShipCheck Demo"], open [SBOX-9, SBOX-10, SBOX-11], releaseWorkOk=true); SHIP-1 peopleStatus attempted=false ok=false (honest); list-blockers incidents [] openIncidentCount 0; **blastRadius live in get-readiness, 1 row** (components:1, openChildren:2, openBlockers:1, sev1:0, sev2:0). Evidence `docs/evidence/mcp-*-round36.json` (10 files); verifier `mcp-client/mcp-verify-round36.mjs`.
- **Numbers this round:** tests **432/432** (420 + 11 ronde-13 [blastradius 5 + report 6] + 1 PR #116 manifest-derived tool-count test); `npm run validate` PASSED (0 errors, 0 warnings), 17 scopes, 8 MCP actions; vite build clean. Docs sync in this PR: README + DEVPOST-FINAL to 432/432, v9.0.0, HEAD 5943f6e, run 48369527824; checker `check-docs-numbers.mjs` PASSED.
- **Video:** v11-rev2 (102.61 s, 4,045,930 bytes, sha256 37d74e8c17da48951bd2fcbd170860654557788ca36d1feae10599f9e6a28252) — end card pins v9.0.0 (432/432, 8 MCP tools, 17 scopes), matching live; footage + narration byte-identical in content to v11-rev (only the final 5 s end card re-cut, 10 Dec 2026). Ready for upload; v10 stays the fallback.
- **Not yet proven live (honest):** (1) the Confluence Go/No-Go Publish button creating a real page (needs a live browser — parent); (2) video v11-rev2 upload to YouTube (parent/browser); (3) re-judge ronde 17 on v9.0.0 + v11-rev2 (Neon/Argon only, Extra High, AI Studio route); (4) clean-tenant dry run; (5) final Devpost submit (target 18 Dec).
