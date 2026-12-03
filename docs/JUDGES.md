# ShipCheck — Judge instructions (Codegeist 2026)

Read this first. Everything below is checkable in ~10 minutes on the demo
site, or on a clean site of your own. No demo account, no paid plan needed
for the panel or MCP (Rovo chat needs a paid plan).

## 1. What to install

- **Install link (Jira):** see docs/DEVPOST-FINAL.md Field 11 (the full
  link with signature lives there — do not guess it).
- **Deployed build:** deploy package HEAD bec18a20,
  deploy run 47217679091 (4 Des 2026, 21/21 steps green) —
  https://github.com/HasanAsgap/shipcheck/actions/runs/47217679091 — unit
  tests 97/97 in CI (run 47217355469) and 97/97 in a fresh clone of main
  HEAD e700ceaa.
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
  connect (Rovo Studio can use the same tools without it).

## 2. Expected numbers — live demo site (aldyfitry67.atlassian.net)

The demo site already has a live SHIP project. Open SHIP-1 ("Payment
provider sandbox migration"):

- **Score 49, band Not ready.** Breakdown (engine-verified 4 Des 2026):
  blocker 15 + open children 13 + due overdue 15 + no test evidence 8
  = 51 → 49.
- **Hard gate:** 1 critical blocker open — SHIP-5 "Payment provider
  sandbox down" (Highest). The gate forces Not ready whatever the score.
- **Findings (4):** 1 open blocker (SHIP-5); Due date passed (2026-11-20);
  2 of 3 child issues still open (SHIP-3, SHIP-2); No test evidence
  linked. PR #1 is linked from the issue and is MERGED
  (merged_at 2026-12-03T13:43:08Z), read live from the GitHub API — a
  merged PR is never deducted, so there is no PR finding.
- **Counts:** children 3, openChildren 2, openBlockers 1,
  openPullRequests 0, prsFromRemoteLinks 0, prsUnknown false, linkedPages 1.
- **TrendPanel:** 39 → 49, "improving" — the score rose when the Confluence
  decision page ("Decision: SHIP-1 ships only after the sandbox migration
  lands") was linked on 3 Des 2026.
- **What-if:** checking "Resolve blocker SHIP-5" shows 49 Not ready → 64
  At risk (+15), "Hard gate clears" — observed live in the browser at
  the 49 baseline (3 Des 2026) and re-confirmed
  against the live scoring engine and the MCP tool (4 Des 2026).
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
2. `get-readiness {"issueKey": "SHIP-1"}` — expect score 49, band Not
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
   — expect before 49 (Not ready), after 64 (At risk), delta +15, gate
   cleared.
5. The MCP answers and the panel score are the same deterministic engine —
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
   `readiness-computed` for SHIP-1. Verified live 3 Des 19:59:30 UTC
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

## 6. PR test (GitHub API read — dev-status 401 is permanent)

Status on the demo site: GitHub for Jira ("GitHub for Atlassian" v6.12.0)
is INSTALLED and the GitHub org (HasanAsgap) IS connected since 4 Des
2026 02:42 WIB ("HasanAsgap is now connected!", All repos). The
dev-status read STILL returns 401 for the app — and it always will: the
Forge product-REST reference says an operation must support OAuth 2.0
and "Only /rest/api/3 paths are supported", and
`/rest/dev-status/1.0/…` is not under `/rest/api/3`, so "Calling an
unsupported operation with asUser() returns a 401" (same 401 "scope does
not match" in the Atlassian Community, 2025-04-16). Connecting the org
syncs PR data into Jira but cannot change how the endpoint authenticates
Forge tokens. Control experiment (diagnose-pr run 47196265113, 4 Des
03:28 WIB): the same endpoint with the site-owner API token answers 200
with 0 PRs and no errors — it works with user credentials and rejects
only Forge tokens. (It returns 0 PRs even with user credentials because
PR #1's title/branch do not mention SHIP-1 — dev-status was never going
to feed PR #1 anyway.)

So the app no longer uses dev-status at all. It reads PRs live from the
GitHub API (`src/github.js`, G2 layer D) using the remote
link already on the issue:

1. Open SHIP-1 in the panel. PR #1 is linked from the issue and is
   closed + merged (verified via the GitHub API 4 Des 2026) — expect it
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

## 7. What is deliberately NOT claimed

- **No fake PRs.** If a linked PR cannot be verified, it is shown with
  review state UNVERIFIED (`counts.prsUnknown: true`) instead of being
  reported as 0 PRs. A remote-link PR is always labelled UNKNOWN.
- **No LLM in the score.** The score is a deterministic formula
  (src/scoring.js, 97 unit tests). $0 LLM cost — no model is invoked
  anywhere in the scoring path.
- **Demo data is labelled.** SHIP-12 (86) / SHIP-27 (34) are bundled
  fixtures, shown only via "View demo data" or the seeder, clearly labelled
  DEMO DATA. The live SHIP-1 numbers (49 / 49 → 64) are real Jira data.
- **Video v5 is 49-era.** The v5 clip opens with the problem, then shows
  a recorded live terminal session on SHIP-1 (49 Not ready, list-blockers
  full contract, what-if 49 → 64) closing on real browser screenshots of
  the live panel at 49, all recorded 4 Des 2026. (File, duration
  and sha256: see docs/DEVPOST-FINAL.md Field 10.) The closing panel
  stills are real browser captures from 3 Des 2026 — score, gate and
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
- `src/actions.js` — panel actions + `makeResolver` + the what-if engine.
- `src/validator.js` + `src/riskcache.js` — the ship-gate
  workflowValidator (warn/block per project, add-only risk cache,
  fail-open) — see §9 for how to verify it live.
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
  "GitHub PR read" card, Project scoring settings).

Proof (all live, all dated):
- `docs/evidence/mcp-live-output-SHIP-1-round8.json` — fresh post-deploy
  MCP run (get-readiness + list-blockers + list-missing-context +
  simulate-what-if + what-if resolving SHIP-5), 4 Des 2026:
  SHIP-1 49 Not ready, identity "user", list-blockers full contract,
  what-if 49 → 64 (+15), gate cleared.
- `docs/evidence/mcp-terminal-session-round8.txt` — the same run as a
  verbatim terminal transcript, plus the recorded pty session behind
  the v5 video clip (14.0 s, exit 0).
- `docs/evidence/` (older files) — round-4 snapshot (score 39, pre-link)
  and round-7 snapshot (score 49, 4 Des 04:16 WIB): kept for history,
  labelled by era in docs/evidence/README.md.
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
**warn** (never blocks). The mode lives in the Jira project property
`shipcheck-ship-gate` — set it with your own Jira API token (a project
admin sets it; the app itself has no `write:jira-work` scope and cannot
write the property).

**How it enforces without a write scope:** the validator has no user, so
it cannot read live blockers the way the panel does. Instead it enforces
an add-only risk cache in Forge KVS (`src/riskcache.js`): every readiness
computation records the open Highest/Critical blockers it found, and a
blocker leaves the cache only on positive evidence of Done. The validator
only CONFIRMS cached keys against the issue's live links — confirmation
can only remove risk, never add it or leak another project's data.
Entries expire after 24 h. Any failure — no cached risk, stale cache,
mode unreadable, confirmation failed — fails OPEN: the transition goes
through and the validator logs `ship-gate-fail-open`.

**Steps (on your own clean site, company-managed project; team-managed
also supported):**

1. Install the app, seed the demo project (§3), and open SHIP-1 in the
   panel once — this records SHIP-5 (Highest, open) in the risk cache.
   (Without this step there is no cached risk and the validator correctly
   lets everything through.)
2. Default mode is warn: move SHIP-1 to Done — the transition goes
   through. In the Forge logs look for `ship-gate-decision` with
   `decision: "warn"` (or `"allow"` if the cache had not recorded yet).
3. Set block mode (your own token):
   `curl -u you@example.com:YOUR_API_TOKEN -X PUT https://YOUR_SITE.atlassian.net/rest/api/3/project/SHIP/properties/shipcheck-ship-gate -H 'Content-Type: application/json' -d '{"mode":"block"}'`
   (a bare string `"block"` works too). Verify with a GET on the same URL.
4. Try to move SHIP-1 to Done again — the transition is REFUSED, and the
   error names the blocker (SHIP-5, "Payment provider sandbox down") and
   how to proceed (resolve the blocker, or set the mode back to warn).
5. Set the mode back to warn (`{"mode":"warn"}`) or delete the property —
   the transition goes through again.
6. Off mode (`{"mode":"off"}`) disables the gate entirely (the validator
   still logs its decision).

**What the validator cannot do (honest limits):** it only knows blockers
the engine has already seen and cached — a Highest blocker created
seconds ago on an epic nobody has opened yet is not in the cache, and
the transition goes through (fail-open by design). The cache is
per-project storage, never shared across projects. The validator never
writes to Jira.
