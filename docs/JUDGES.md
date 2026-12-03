# ShipCheck — Judge instructions (Codegeist 2026)

Read this first. Everything below is checkable in ~10 minutes on the demo
site, or on a clean site of your own. No demo account, no paid plan needed
for the panel or MCP (Rovo chat needs a paid plan).

## 1. What to install

- **Install link (Jira):** see docs/DEVPOST-FINAL.md Field 11 (the full
  link with signature lives there — do not guess it).
- **Deployed build:** HEAD 6a27d86c (deploy package; code HEAD 8d5acd5f), deploy run 47186437994 (4 Des 2026) —
  https://github.com/HasanAsgap/shipcheck/actions/runs/47186437994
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
- **Findings (5):** 1 open blocker (SHIP-5); Due date passed (2026-11-20);
  2 of 3 child issues still open (SHIP-3, SHIP-2); No test evidence
  linked; 1 PR linked from the issue — review status unknown (PR #1).
- **Counts:** children 3, openChildren 2, openBlockers 1,
  openPullRequests 1, prsFromRemoteLinks 1, prsUnknown true, linkedPages 1.
- **TrendPanel:** 39 → 49, "improving" — the score rose when the Confluence
  decision page ("Decision: SHIP-1 ships only after the sandbox migration
  lands") was linked on 3 Des 2026.
- **What-if:** checking "Resolve blocker SHIP-5" shows 49 Not ready → 64
  At risk (+15), "Hard gate clears" — verified against the live scoring
  engine 4 Des 2026; the panel's what-if was observed live at the 39
  baseline as 39 → 54 (3 Des 20:53 WIB), re-observe in the browser to
  confirm 49 → 64.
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
   "jira-only" if Teamwork Graph is unavailable — same score either way).
3. `list-blockers` — expect 1 blocker (SHIP-5). `list-missing-context` —
   expect the overdue due date, the two open children, the missing test
   evidence (the decision page is linked now, so that finding is gone).
4. `simulate-what-if {"issueKey": "SHIP-1", "resolveBlockers": "SHIP-5"}`
   — expect before 49 (Not ready), after 64 (At risk), delta +15, gate
   cleared.
5. The MCP answers and the panel score are the same deterministic engine —
   the numbers must match.

## 5. Drift trigger verification (exact steps)

The trigger re-scores an issue when it changes, so the score history grows
without anyone opening the panel. Two events are subscribed (manifest.yml
`trigger` module): `avi:jira:updated:issue` (any FIELD modified) and
`avi:jira:commented:issue` (a comment created or edited).

**Field change (the reliable stimulus):**

1. Open SHIP-2 ("Migrate sandbox credentials") in Jira.
2. Add the label `shipcheck-verify` (a non-scoring field — the score must
   NOT change).
3. Wait at least 3 minutes. Forge delivers trigger events on a platform
   queue that can take up to 3 minutes — checking after 1 minute proves
   nothing.
4. In the Atlassian Developer Console → ShipCheck → Production → Logs,
   look for BOTH lines for SHIP-2 (no panel open during the wait):
   `drift-trigger-done` (with `eventType: "avi:jira:updated:issue"`) and
   `readiness-computed` for the same key. A no-change trigger correctly
   adds NO new TrendPanel point (snapshots are recorded only when the
   score/band changed or >24h passed — src/history.js `shouldAppend`) —
   the log lines are the proof, not a new point.

**Comment (the second stimulus):**

1. Post any comment on SHIP-1.
2. Wait at least 3 minutes.
3. Look for `drift-trigger-done` with
   `eventType: "avi:jira:commented:issue"` and key SHIP-1, plus
   `readiness-computed` for SHIP-1. Again, no new TrendPanel point is
   expected (score unchanged at 49) — the log lines are the proof.

**Why this matters:** the round-4 verification used a comment as the
stimulus for `updated:issue` — but on Jira Cloud, comments do NOT fire
`updated:issue` (comments were removed from issue_updated; the Atlassian
Forge events reference lists `avi:jira:commented:issue` as the separate
comment event). The trigger code was not at fault; the test was. The
comment event (added fix round 5) closes the gap.

## 6. PR test (once GitHub for Jira is connected)

Status on the demo site: GitHub for Jira ("GitHub for Atlassian" v6.12.0)
is INSTALLED, but the GitHub org (HasanAsgap) is NOT connected — the
"Authorize GitHub" button stays disabled until the GitHub account enables
2FA (also required before 16 Jan 2027). Until then the dev-status read
returns 401 and the panel reports "PRs unavailable". The re-test below runs
the moment the org is connected:

1. Connect the GitHub org: Atlassian Administration → Connected apps →
   GitHub for Jira → Connect GitHub Cloud → authorize org HasanAsgap.
2. Check the raw dev-status shape first: call
   `/rest/dev-status/1.0/issue/detail` for SHIP-1 (numeric id 10000) with
   the site-owner token — the same endpoint the app reads (src/jira.js
   `fetchPullRequests`). The app's mapping was written for the Bitbucket
   dev-status shape; GitHub's shape is unverified live — if the fields
   differ, the mapping must be fixed before the panel can read PRs.
3. Open SHIP-1 in the panel. Expected once PR #1 is read from dev-status:
   - PR #1 unapproved + checks failing → score 31 (49 − 18:
     prUnapprovedEach 8 + prFailedChecksEach 10), finding
     "pull-requests", severity high.
   - PR #1 approved + checks passing → score 49 (deduction 0).
   - PR #1 unapproved only → score 41 (deduction 8).
   These three cases are locked in as unit tests (src/scoring.test.js,
   "live SHIP-1" tests) — the engine already computes them; the live test
   proves the dev-status read feeds the engine.
4. Until the org is connected, the only PR signal is the remote-link
   fallback: PR #1 is shown as "linked from the issue, status unknown" and
   is NEVER deducted (counts.prsFromRemoteLinks: 1).

## 7. What is deliberately NOT claimed

- **No fake PRs.** If dev-status fails, the panel says "PRs unavailable"
  (counts.prsUnknown: true) instead of reporting 0 PRs. A remote-link PR
  is always labelled UNKNOWN.
- **No LLM in the score.** The score is a deterministic formula
  (src/scoring.js, 58 unit tests). $0 LLM cost — no model is invoked
  anywhere in the scoring path.
- **Demo data is labelled.** SHIP-12 (86) / SHIP-27 (34) are bundled
  fixtures, shown only via "View demo data" or the seeder, clearly labelled
  DEMO DATA. The live SHIP-1 numbers (49 / 49 → 64) are real Jira data.
- **Video v3 is 39-era.** The v3 clip (1:05–1:38) shows the live baseline
  as it was when recorded (39, what-if 39 → 54). v4 re-records it at 49 /
  49 → 64 with moving screen recordings only.
- **Not on the Marketplace.** ShipCheck is deliberately NOT listed on the
  Atlassian Marketplace: the installation link installs this exact build,
  so judges test the code in this repo, not a frozen store listing.
