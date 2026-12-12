# ShipCheck — Devpost submission FINAL (Codegeist 2026)

> Status 11 Dec 2026: numbers and examples synced to the LIVE baseline
> (SHIP-1, score 41, what-if 41 → 56), MCP round 41 PASSED 8/8
> (11 Dec 2026, under v9.3.1 — live SBOX-1 74, SBOX-12 37, see Field 7 step 3b), and deploy
> package HEAD 508bb32 (deploy run 48611248010, `forge lint` clean,
> deployed v9.3.1; unit tests 484/484, 8 MCP tools, 17 scopes).
> Docs updated 11 Dec 2026 (video v11-rev5 + MCP round 41 evidence); docs-only
> commits on top of the deployed HEAD do not change what is live.
> The older `DEVPOST-DRAFT.md` is superseded — the bonus claimed is
> Atlassian MCP, not Teamwork Graph.
> Deadline confirmed from the official rules: the Submission Period
> closes 22 Dec 2026 12:00 PT = 23 Dec 2026 03:00 WIB.

- Submitter: **HASAN ASGAP**
- Email / Devpost account: **aldyfitry67@gmail.com** (Devpost username `hasan-asgap`)
- Deadline: **22 Dec 2026 12:00 PT = 23 Dec 2026 03:00 WIB**
- Internal target: 18 Dec 2026

## Field 1 — Title

```
ShipCheck — Release Confidence for Jira
```

## Field 2 — Tagline

```
The release gate that blocks — not just a score that warns. Know in one glance whether an epic is ready to ship, and exactly what is still missing.
```

## Field 3 — Category

```
Apps for Software Teams
```

## Field 4 — Bonus Prizes (MCP primary; tick every bonus the form allows)

```
Best app with Atlassian MCP
```

One submission can win at most one Grand Prize + one Bonus Prize
(official rules §8) — but the official page asks entrants to identify
"which category and bonus prizes" (plural) they are submitting to, and
published rivals enter two or three bonuses at once. ShipCheck qualifies
for three: Best app with Atlassian MCP (primary — 8 tools, five reads +
three guarded writes), Best Agents (rovo:agent + rovo:skill + 8 rovo:action
modules) and Best apps with Teamwork Graph integration (curated TWG reads:
teams, comments, goals, people context). At submit time, tick every bonus
the form allows; winning is capped at one bonus, entering is not. Optional
write-ups for the two extra bonuses are in Field 8b/8c below. Marketplace
is NOT claimed (deliberately not listed — see Known limits).

## Field 5 — Description

```
What makes ShipCheck different from another readiness score: every number below comes from LIVE Jira data, not a demo. The MCP server answers get-readiness on the real epic SHIP-1 with score 41 (Not ready) and a hard gate naming the real blocker SHIP-5; the what-if simulator says resolving SHIP-5 lifts it to 56 (+15, At risk); in the Jira panel the blocker key SHIP-5 is a link that actually opens the blocker (verified live, 3 of 3 clicks); the Score history shows 49 → 41 after an open unapproved PR was linked (10 Dec 2026) — the score got worse because the evidence did, which is the point. No other ShipCheck-named entry shows its engine working on real data like this.

What no other ShipCheck-named entry does is enforce the decision. At least four other entries share the ShipCheck name outright (Devpost: shipcheck-release-readiness-for-jira-teams, ship-check-m7lfup, ship-check-dmholr; GitHub: slowwwkiss/shipcheck) and half a dozen more crowd the same idea — all of them score or advise, none of them blocks a release. ShipCheck is a gate, not a dashboard: an open critical blocker forces NO-GO whatever the score (fail-closed); a second-person approval expires the moment a new critical blocker appears or the score drops; the what-if simulator runs on the same engine as the verdict; every decision is written as a deduped audit comment to the real Jira comment thread; and the MCP server writes back — request-reviewer-approval asks a second person to review the release (it never approves anything by itself), and cut-open-children-to-version moves an epic's open children to the next fixVersion and re-scores live (SBOX-1 74 → 80 in the current video, dry-run preview first, confirm to execute, then restored to 74; the earlier 89 → 95 recording was 6 Dec 2026, see Field 7 step 3b). No other ShipCheck-named entry enforces the decision.

Release go/no-go meetings run on gut feel because the context is scattered: blockers live in Jira, approvals in Bitbucket, decisions in Confluence, and who is overloaded lives in nobody's head. ShipCheck puts one release-confidence score (0–100) on every Jira epic, story and task, with a checklist of exactly what is still missing — open blockers, unapproved or failing pull requests, stale or missing Confluence decision pages, no test evidence, overloaded assignees, due-date risk.

Hard gates guard the verdict: one open critical blocker forces NO-GO whatever the score, and any open blocker caps the band at At risk — the score is evidence, the gate is the decision. A what-if simulator answers "what would the score be if we fixed X" with the same engine (live, SHIP-1: 41 → 56 if the Highest blocker SHIP-5 is resolved).

Release decisions shouldn't rely on LLM guesswork — and they shouldn't cost per call either. The score is a transparent, unit-tested formula (start at 100, deduct per risk, every deduction capped), computed from Jira, Confluence, and Atlassian's Teamwork Graph — pull requests are read live from the GitHub and Bitbucket APIs, with a graceful fallback to the Jira REST API so the panel still renders when Teamwork Graph is unavailable. It costs $0 in LLM calls: no model is invoked anywhere in the scoring path, so the score never changes between checks and judging never burns a developer's AI budget. Every read runs as the person asking (asUser first), so the score never leaks work the viewer is not allowed to see; settings changes need a project admin. A project dashboard ranks every epic by score. A Rovo agent answers "is this epic ready to ship?" in chat, and the same eight tools are exposed over MCP (rovo:mcp) so external agents and IDEs can ask the same question: get-readiness, list-blockers, list-missing-context, simulate-what-if, get-release-readiness, request-reviewer-approval, cut-open-children-to-version, create-refinement-subtask — the last three write: request-reviewer-approval asks a second person to review the release and posts the request as a comment on the epic, but it never approves anything by itself; cut-open-children-to-version moves an epic's open children to a fixVersion and re-scores live (dry run first, confirm to execute); create-refinement-subtask creates a real refinement sub-task per selected open blocker or open child, so the work the what-if assumed away is tracked instead of vanishing (dry-run preview first, confirm to execute; the live score can drop, and the preview says so). A workflow validator can stop the move to Done while a critical blocker is open (warn by default, note/block on request, always fails open).

Multi-user, proven live 5 Dec 2026 on the same v7.9.0 build: a team "ShipCheck Demo" (Hasan Asgap + two test accounts) and a disposable epic SBOX-39 scoring 65 (At risk) — MCP get-readiness returns people[] = 3, all with teamNames ["ShipCheck Demo"], source "twg+jira"; the panel "Who to ask" shows a real second reviewer from each test user's view ("No one else to ask" never appears); request-reviewer-approval to Test User 1 returns status "requested", commentId 10038, selfRequest false, mirror ok — and the GovTimeline + panel show "Approval requested from Test User 1 at score 65" (11.30.54). Cleanup done, baselines intact (SHIP-1 49, SBOX-1 89, SBOX-12 37). Honest limit: the two other members are test accounts (aldyfitry67+test1/2@gmail.com) created only for this demo, not real colleagues; Teamwork Graph multi-user reads do not work on the clean-test site (org permission), so this proof is demo-site only. Evidence: docs/evidence/mcp-live-output-SBOX-39-9d.json + docs/evidence/mcp-request-live-9d.json.

The panel also keeps a score history per epic (trend over releases) and an interactive what-if preview, so the team sees whether readiness is improving and exactly which fix moves the number. The history is recorded on every check and on every issue update or comment (drift trigger); the panel shows a dependency graph of the epic, its blockers and its children; and each project can tune the deduction weights and score bands on the Release Dashboard — the panel, Rovo, MCP and what-if all score with the same configuration.

How it scores against the judging rubric — one line of evidence per criterion:
- Technological Implementation (20%): 484 unit tests (incl. gate override reason, SEV incidents, runbook freshness + configurable runbook SLA, TWG people context + reviewer suggestions, Reviewer mode, auto audit comment, verdict-first async audit comment, audit-comment dedupe, property unwrap, Confluence v2 page read, Admin Setup Status, named policy presets (Strict/Standard/Hotfix), approval display names (no raw accountId), Confluence publish-space resolution (display/tiny/viewpage URL parsing + v2 title lookup, no new scope), executable what-if cut (7th MCP tool) + one-click refinement sub-task creation from the What-If preview (8th MCP tool, create-refinement-subtask); 14 tunable weights + SEV-1 hard gate (default off, Strict preset → sev1) + approval display-name fixes (no raw accountId)); one deterministic engine shared by panel + Rovo + MCP + what-if; hard gates + ship-gate workflowValidator (warn/note/block, fail-open); KVS history + drift trigger; Teamwork Graph reads with a Jira-only fallback; PRs read live from the GitHub API (optional read-only PAT, 5,000/hour) and the Bitbucket API (public repos, no auth); unreadable PRs fall back to remote links (state UNVERIFIED, never deducted); reads run as the viewer, settings changes need a project admin.
- Design (20%): one question per surface — gauge + NO-GO banner + checklist with a next action per finding; dependency-graph SVG; dashboard ranked lowest-first; project scoring settings.
- Potential Impact (20%): replaces gut feel in every release go/no-go meeting with auditable evidence; the what-if names exactly which fix moves the number (SHIP-1: 41 → 56 by resolving SHIP-5).
- Innovation / Idea (20%): gates, not vibes — the score is evidence, the gate is the decision; per-project PolicyConfig instead of hardcoded weights; the same engine answers in Jira, in Rovo chat, and over MCP; $0 LLM cost.
- Presentation (20%): video v11-rev5 2:57 (<5 min, Public https://www.youtube.com/watch?v=6pYjRI-6gKA) opening with the problem,
  then a live agent MCP session on real data (round 20, 14 tool calls, all 8 tools: SHIP-1 41,
  what-if 41 → 56, cut SBOX-1 74 → 80 + restore → 74) opening with the Jira hook (ring 41) cut to Tools (8) full-frame,
  then real browser stills: Strict preset ring 0/100 → restore 41/100, Publish to Confluence page 3833883, MEDIUM "1 unapproved PR" in full,
  Gate history in full, What-If 41 → 56, Reviewer "Reviewer Mode is off"; closing on the end card (484/484 tests · v9.3.1 · HEAD 382c6d9 ·
  deploy run 48611248010). Fixtures moved after the live proof; live demo project
  + labelled fixtures; skill.md + rovo:skill so a third-party agent can
  try the tools in 2 minutes. Honest limits: the agent clip is the only moving footage (the browser has no screen recorder — the rest is real stills);
  the Settings preset has no Settings-page visual (Settings renders only in the Release Dashboard — the ring 0 → 41 stills + honest narration carry it);
  old CDP agent beats (49 → 64, 89 → 95) are bridged by a whiplash caption to live 41 → 56; one still still shows "No component"
  (captured before the §9 component assignment). v11-rev5 uploaded 11 Dec 2026, Public at https://www.youtube.com/watch?v=6pYjRI-6gKA (see Field 10);
  v11-rev4 FINAL remains Public at https://www.youtube.com/watch?v=VTYVlZDCbPw; v11-rev3 remains Public at https://www.youtube.com/watch?v=7Y-Zv_ObdJQ; v10 remains Public at https://youtu.be/f0OnC0LuEn8; v9 remains Public at https://youtu.be/Far7POpOAdc.

Live on the demo site, SHIP-1 scores 41 (Not ready) — real Jira data, re-verified 11 Dec 2026 via MCP round 41 (8/8 tools, identity "user", source "twg+jira"; evidence docs/evidence/mcp-*-round41.json). The live panel shows the critical-blocker gate naming SHIP-5 plus five findings (open blocker, due date passed, 2 of 3 children open, 1 unapproved PR, no test evidence). The 49 reading in older evidence predates linking the open PR #120 on 10 Dec 2026. PR #1 is linked and MERGED (merged_at 2026-12-03T13:43:08Z), read live from the GitHub API — a merged PR is never deducted. The bundled demo data shows the other end of the scale — SHIP-12 scores 86 (Ready), SHIP-27 scores 34 (Not ready) — clearly labelled DEMO DATA in the video and computed by the same engine.

Known limits, stated plainly: the Jira dev-status read for pull requests returns 401 for Forge tokens on every site — proven, not guessed: the Forge product-REST reference says only /rest/api/3 paths are supported, and dev-status is not one; the GitHub org was connected 4 Dec 2026 and the 401 persisted; the same endpoint with the site-owner token answers 200 (diagnose-pr run 47196265113). So ShipCheck no longer calls dev-status at all: it reads PRs live from the GitHub API (src/github.js) and the Bitbucket API (src/bitbucket.js) instead, using the remote link already on the issue — a PR it cannot read is shown with review state UNVERIFIED and never deducted, never invented as 0. The video v9 MCP clip is a recording of a real terminal session (4 Dec 2026, 41.73 s, exit 0) showing the live baseline (49, what-if 49 → 64, fixVersion roll-up Unreleased 49, Bitbucket PR #20 MERGED / #1 DECLINED); most closing panel stills are real browser captures from 4 Dec 2026 — score, gate and findings identical to live now — except the dashboard-panel still, which is a local render of the real production bundle fed with live MCP data (not direct browser pixels; disclosed here, not passed off as a screenshot). ShipCheck is deliberately NOT listed on the Atlassian Marketplace: the installation link below installs this exact build, so judges test the code in this repo, not a frozen store listing.
```

## Field 6 — How it meets the technology requirement

```
Built on Atlassian Forge (manifest.yml, Custom UI, Node.js 24 runtime).
Integrates with Jira (jira:issuePanel, jira:projectPage), Confluence
(decision pages), Teamwork Graph (curated GraphQL reads: issues, statuses, comments, users,
pages, projects, teams, goals) and Rovo (rovo:agent + 8 rovo:action
functions + rovo:skill, exposed again via rovo:mcp). Pull requests are read
live from the GitHub API (src/github.js) and the Bitbucket API
(src/bitbucket.js) via the remote link on the issue —
Jira dev-status returns 401 for Forge tokens on every site (it is not a
/rest/api/3 path), so the code no longer calls it at all; when the PR read fails
too, PRs fall back to the issue's remote links (state UNVERIFIED, never
deducted). Reads run as the viewer (asUser first, asApp only for the system
trigger); settings changes need a project admin, PAT changes a site admin.
A jira:workflowValidator module enforces the ship gate (warn by default,
block on request, fail-open, add-only risk cache). The scoring model is a plain
published formula in src/scoring.js — no black box. Scores persist in
Forge KVS (storage:app scope): a per-issue score history and a
per-project PolicyConfig (weights + bands, edited on the dashboard). A
drift trigger (avi:jira:updated:issue + avi:jira:commented:issue + avi:jira:assigned:issue + avi:jira:created/deleted:issuelink)
re-scores an issue whenever it changes or is commented on. The panel also renders a dependency graph (epic ↔ blockers ↔
children) from the same engine input as the score.
```

## Field 7 — Testing instructions (for judges)

```
Full judge instructions (clean-site install, seed, trigger + PR
verification) are in docs/JUDGES.md in the repo.

PATH A — Jira panel (works on any Jira site, no paid plan needed):

1. Open the installation link (below) and install on a Jira site.
   An org admin approves the scopes, including the new `storage:app`
   scope (KVS for score history + project settings). The
   admin approves it once after install/upgrade (Administration →
   Connected apps → ShipCheck); until then the app still works on
   defaults (scores, gates, what-if, MCP) but records no history and
   cannot save project settings — and says so. Without the Teamwork
   Graph scopes the panel still runs in Jira-only mode and says so —
   same scores, same checklist.
1b. For verified PR review status, link the PR from the issue (Jira issue
   → ⋯ → Link → Web Link, paste the GitHub PR URL). ShipCheck reads the
   PR live from the GitHub API — no GitHub for Jira install needed, no
   PAT needed for public repos (60/hour shared; a site admin can store a
   fine-grained read-only PAT on the Release Dashboard "GitHub PR read"
   card for 5,000/hour). Jira dev-status cannot verify PRs for this app
   on any site: it returns 401 for Forge tokens (proven — see
   docs/JUDGES.md §6). If the GitHub read fails, the linked PR is shown
   with review state UNVERIFIED and the score never deducts for a PR it
   cannot verify. Bitbucket PRs are read live the same way (src/bitbucket.js; public repos need no auth — see docs/JUDGES.md §6). On the demo site the GitHub org IS connected (4 Dec
   02:42 WIB) and PR #1 is linked from SHIP-1 — it is read live
   (merged → never deducted, score stays 49). See
   docs/JUDGES.md §6 for the exact live re-test with an open PR
   (expected: unapproved + failing checks → 31; approved + passing → 49;
   unapproved only → 41).
1c. ATTACH the ship-gate validator to the Done transition (REQUIRED —
   without this the gate never runs): declaring `jira:workflowValidator`
   in the manifest only registers the validator in Jira; a project admin
   must add it in Project settings > Workflows > edit the workflow >
   select the transition to Done > Validators > add "ShipCheck ship gate"
   > Publish. The 4 Dec 2026 live test proved a declared-but-unattached
   validator never fires (block mode, epic + Highest blocker, still
   sailed to Done, zero log lines) — and the re-test WITH the validator
   attached PASSED the same day (epic SHIP-8 + Highest blocker SHIP-9
   refused, Forge log decision "block", invocation 9c8fa707; restore
   confirmed, SHIP-1 never moved). The settings page (Project settings
   > ShipCheck) shows "Validator last ran …" once it has run, or "has
   never run on this project yet" while it is still unattached. Full
   steps + the two failure modes: docs/JUDGES.md §9.
1d. CLEAN-SITE NOTE (a second install exists for judges who want a
   fresh site, not the demo data): shipcheck-clean-test.atlassian.net
   is a clean Jira + Confluence site with the app installed and the
   demo project seeded (seed run 47626250834, 6 Dec 2026). It runs on a
   Premium trial — Jira expires ~4 Jan 2027, Confluence ~5 Jan 2027 —
   but the app needs no paid plan: after the trial it drops to Free
   (1 user, Free allows 10) and keeps working. On a clean site the
   panel, scoring, dashboard, what-if, cut and validator attach all
   work after seeding. What does NOT work there: Teamwork Graph
   multi-user reads (org permission — the multi-user proof in Field 5
   is demo-site only), and the MCP token in the repo's evidence files
   is bound to the demo site (a judge connecting MCP consents on their
   own site). All live evidence in this submission was produced on the
   demo site aldyfitry67.atlassian.net unless a step says otherwise.
2. Open any epic — the ShipCheck panel shows the score and checklist.
   On the demo site the live SHIP project is already there: open SHIP-1
   ("Payment provider sandbox migration") — expect score 41, band
   "Not ready", with the critical-blocker gate naming SHIP-5 and the
   checklist of top findings (open blocker, due date passed, 2 of 3 child
   issues still open, 1 unapproved PR, no test evidence). Two PRs are
   linked from SHIP-1 and read live from the GitHub API: PR #1 MERGED
   (never deducted) and PR #120 OPEN + unapproved (−8; linking it on
   10 Dec 2026 moved the score 49 → 41, shown in Score history). The
   Confluence decision page is linked, so that finding is gone — the
   score had risen 39 → 49 when it was linked on 3 Dec 2026.
   On a fresh site, seed the demo project from docs/DEMO-SEED.md with
   `npm run seed` (scripts/seed-demo.mjs) or build it by hand in minutes.
   If the site is empty, the panel's "View demo data" button renders the
   bundled demo epics (SHIP-12 approx. 86 Ready, SHIP-27 approx. 34 Not
   ready) from fixtures, clearly labelled as sample data.
3. Open the ShipCheck project page for the ranked dashboard.
4. In Rovo Chat ask: "Is SHIP-1 ready to ship?" and "What is blocking
   SHIP-1?" (Rovo needs a paid plan; on a free site the panel runs in
   Jira-only mode.)

PATH B — MCP (for the Best app with Atlassian MCP bonus):

0. Enable external MCP exposure for ShipCheck on the site (a site admin
   does this once per installation): Atlassian Administration → Apps →
   Sites → [site] → Connected apps → ShipCheck → enable the eight tools.
   External exposure is OFF by default — without this step an external
   client cannot connect (Rovo Studio can use the same tools without it).
1. On a site with Rovo/MCP enabled, connect an MCP client (MCP Inspector,
   Claude Desktop, Cursor, or VS Code MCP) to the ShipCheck MCP server
   (rovo:mcp module, key shipcheck-mcp) at
   https://mcp.atlassian.com/forge/cc9d2c11-d724-4221-b7a9-6d7ff4a09686.
   The server asks for a site + OAuth consent first. A `skill.md` for
   third-party agents is in the repo root.
2. Call get-readiness with {"issueKey": "SHIP-1"} — expect score 41,
   band "Not ready", a "critical-blocker" gate naming SHIP-5, plus the
   top findings (exact shape: see Field 8).
   Then call list-blockers and list-missing-context with the same key —
   expect the one open blocker (SHIP-5) with key, summary, status,
   priority and a real deep link, the overdue due date, the two
   open child issues and the missing test evidence, each with a next
   action. (The decision page is linked now, so that finding is gone —
   the example in Field 8 is the current run; the 39-state run
   is kept verbatim in docs/evidence/ for history.)
   (SHIP-1 is the live epic on the demo site — see Field 8. On a fresh
   site, seed the demo project first per Path A step 2, or the calls
   answer "does not exist".)
3. Call simulate-what-if with {"issueKey": "SHIP-1", "resolveBlockers":
   "SHIP-5"} — expect before 41 (Not ready) and after 56 (At risk),
   delta +15, with the critical-blocker gate cleared.
3b. Call cut-open-children-to-version with {"issueKey": "SBOX-1"} —
   expect a DRY-RUN preview (dryRun true, executed false): its open
   children cut to the next fixVersion, before 74 (At risk), after 80
   (Ready) — nothing is written (MCP round 41, 11 Dec 2026; evidence
   docs/evidence/mcp-cut-preview-round41.json). Only a second call with
   dryRun false AND confirm true executes; the executed cut + restore
   in the current video ran 74 → 80 → 74. Older evidence shows higher
   SBOX-1 baselines (89 on 6 Dec, 81 on 7 Dec) because the calendar
   moved it past its due date, not because the code changed.
4. Compare with the Jira panel: the MCP answers and the panel score are
   the same deterministic engine, so the numbers must match.
```

## Field 8 — Bonus write-up: Best app with Atlassian MCP

```
ShipCheck exposes its whole release-readiness engine as an Atlassian MCP
server (rovo:mcp module, key shipcheck-mcp, in manifest.yml). Any MCP
client — an IDE, Claude Desktop, Cursor, or an external agent — can ask
the same questions the Jira panel answers, and gets the same deterministic
score back, not an LLM guess.

Tools (five reads + three guarded writes):
- get-readiness { issueKey } — 0–100 score, band (Ready / At risk /
  Not ready), hard gates (a critical blocker forces NO-GO), top findings,
  source (Teamwork Graph + Jira, or Jira-only).
- list-blockers { issueKey } — open "is blocked by" issues with the full
  contract: key, summary, status, priority and a real Jira deep link
  (verified live 4 Dec 2026: SHIP-5, Backlog, Highest,
  https://aldyfitry67.atlassian.net/browse/SHIP-5). In the Jira panel the
  blocker key is also a clickable link that navigates to the blocker
  issue, verified live 3 Dec 18:48 WIB: SHIP-5 in the NO-GO banner, in
  the finding row, and "Open evidence" all open /browse/SHIP-5).
- list-missing-context { issueKey } — unapproved/failing PRs, stale or
  missing Confluence pages, no test evidence, overloaded assignees,
  due-date risk, each with a next action and a link.
- simulate-what-if { issueKey, resolveBlockers, resolveChildren,
  approvePRs, fixChecks, linkDecisionPage, addTestEvidence } — re-runs
  the same engine on assumed fixes and returns the score and band before
  and after, the delta, and the assumptions applied. Nothing is written;
  the simulation is computed, not guessed.
- get-release-readiness { projectKey, version? } — the release roll-up:
  every fixVersion with its worst epic score and band (a release is only
  as ready as its least-ready epic), plus the scored epics. Pass a
  version name to score one release alone; an unknown version errors
  and lists the known names. Verified live 4 Dec 2026: SHIP rolls up to
  one group "Unreleased", worstScore 49, band Not ready, epics
  ["SHIP-1"].
- request-reviewer-approval { issueKey, reviewerAccountId?, reason? } —
  asks a second person to review the work item: records a pending
  approval request and posts a comment naming the reviewer, the score
  and the open critical blockers. It NEVER approves anything by itself —
  the reviewer approves in the Jira panel. Reviewer Mode must be enabled
  for the project first.
- cut-open-children-to-version { issueKey, childKeys?, targetVersion?,
  dryRun?, confirm?, restore? } — the What-If cut as a real write:
  moves the epic's open children to a fixVersion and re-scores live
  (SBOX-1 89 → 95 when its 3 open children are cut to "1.0"). Dry run
  by default — the first call only returns the preview (children, target
  version, score before/after) and writes nothing; a second call with
  dryRun false AND confirm true executes. restore:true undoes a cut.
  The cut is announced on the epic with a key-only audit comment.
- create-refinement-subtask { issueKey, itemKeys?, dryRun?, confirm? } —
  the What-If fix as a real write: creates a refinement sub-task in Jira
  per selected open blocker / open child, so the work the what-if assumed
  away is tracked instead of vanishing. Dry run by default — the first
  call only returns the preview and writes nothing; a second call with
  dryRun false AND confirm true executes. The preview warns the live
  score may drop (a blocker sub-task under an epic is a new open child);
  execute re-reads live and reports the real after-score, never the
  plan's. Proven live: dry-run preview in MCP rounds 35 + 36 (evidence
  docs/evidence/mcp-subtask-preview-round35.json +
  mcp-subtask-preview-round36.json).

Example — get-readiness {"issueKey": "SHIP-1"} returns (exact output,
verified LIVE 4 Dec 2026 via MCP client against the demo site
aldyfitry67.atlassian.net — full output in
docs/evidence/mcp-live-output-SHIP-1-round14.json):
{
  "issueKey": "SHIP-1",
  "summary": "Payment provider sandbox migration",
  "status": "Backlog",
  "score": 49,
  "band": "Not ready",
  "gates": [
    {
      "id": "critical-blocker",
      "title": "1 critical blocker open",
      "detail": "SHIP-5: Payment provider sandbox down",
      "url": "https://aldyfitry67.atlassian.net/browse/SHIP-5"
    }
  ],
  "source": "twg+jira",
  "identity": "user",
  "topFindings": [
    "blocker: 1 open blocker",
    "blocker: Due date passed (2026-11-20)",
    "high: 2 of 3 child issues still open",
    "medium: No test evidence linked"
  ],
  "counts": {
    "children": 3,
    "openChildren": 2,
    "openBlockers": 1,
    "openPullRequests": 0,
    "prsFromRemoteLinks": 0,
    "prsUnknown": false,
    "linkedPages": 1
  },
  "notes": [
    "1 PR(s) read live from the GitHub API."
  ]
}
Live state 4 Dec 2026: the decision page is linked
(linkedPages 1) and PR #1 is MERGED (merged_at 2026-12-03T13:43:08Z) —
read live from the GitHub API, so prsUnknown is false and there is no PR
finding. The 39-state run (pre-link, linkedPages 0, prsUnknown true,
5 findings incl. "No linked Confluence decision or spec page") is kept
verbatim in docs/evidence/ for history. Teamwork Graph reads succeed
(the queries return genuinely empty results for SHIP-1: no comments, no
goals yet). The score itself is computed from live Jira data. (Earlier drafts
of this example showed hand-written finding strings and fixture numbers —
those did not match the real output and were corrected 3 Dec 2026.)
The GitHub-API read (src/github.js) and the Bitbucket-API read
(src/bitbucket.js): PRs are read live
from api.github.com / api.bitbucket.org via the issue's remote link (open → OPEN, merged →
MERGED, closed → DECLINED) and deducted like dev-status PRs (18/8/0). A
PR the API cannot read falls back to the remote link with review status
UNKNOWN and is never deducted as unapproved.
The what-if simulation uses the project's configured weights and bands
when a project has customised them (Release Dashboard → Project scoring
settings); on SHIP-1 the defaults apply.

Example — simulate-what-if {"issueKey": "SHIP-1", "resolveBlockers":
"SHIP-5"} returns (verified live the same way, 4 Dec 2026, and
against the live panel + scoring engine): before { score: 49, band:
"Not ready", gates: [critical-blocker] }, after { score: 64, band:
"At risk", gates: [] }, delta +15, applied ["Resolve blocker SHIP-5"].

Example — list-blockers {"issueKey": "SHIP-1"} returns (verified live
the same way, 4 Dec 2026): { "issueKey": "SHIP-1", "score": 49,
"band": "Not ready", "openBlockerCount": 1, "blockers": [{ "key":
"SHIP-5", "summary": "Payment provider sandbox down", "status":
"Backlog", "priority": "Highest", "url":
"https://aldyfitry67.atlassian.net/browse/SHIP-5" }], "identity":
"user" }.

The current demo video (v11-rev5, 2:57, Public) shows a live agent MCP
session on real data — 14 tool calls across all eight tools: SHIP-1 41,
what-if 41 → 56, cut SBOX-1 74 → 80 + restore → 74 — opening on the Jira
panel (ring 41) and the Tools (8) list. Older clips in the same video
(49 → 64, 89 → 95) are dated recordings bridged by an on-screen caption
to the live numbers. A `skill.md`
for third-party agents (endpoint, tools, exact response shapes) is in the
repo root, and a full `rovo:skill` module ships in
skills/shipcheck-readiness/.
```

## Field 8b — Optional bonus write-up: Best Agents (Rovo/Assignable)

```
ShipCheck ships a Rovo agent ("ShipCheck", rovo:agent in manifest.yml)
backed by eight reusable rovo:action modules and a rovo:skill module
(skills/shipcheck-readiness/SKILL.md), so other agents can invoke the
same release gate as tools: get-readiness, list-blockers,
list-missing-context, simulate-what-if, get-release-readiness, plus three
guarded writes (request-reviewer-approval — never self-approves;
cut-open-children-to-version and create-refinement-subtask — dry-run
preview first, confirm to execute). The agent answers from the same
deterministic engine as the Jira panel ($0 LLM cost in the scoring path),
so an agent verdict and a panel verdict can never disagree. In Rovo Chat:
"Is SHIP-1 ready to ship?" / "What is blocking SHIP-1?" (Rovo needs a
paid plan; the panel and MCP paths work without it.)
```

## Field 8c — Optional bonus write-up: Best apps with Teamwork Graph integration

```
ShipCheck consumes the Teamwork Graph API (curated GraphQL, asUser) for
the context Jira REST cannot see: who holds the open work and which team
they are on (people[] with teamNames + openReleaseKeys), comments, and
linked goals — shown in the panel ("Who to ask", reviewer suggestions)
and returned by the MCP tools with source "twg+jira" and a per-source
coverage map. Honest boundary: Teamwork Graph is an enrichment layer,
never a scoring input — assignee load is counted by exact JQL so every
surface scores identically, and when the graph cannot be read (e.g. the
clean-test site's org permission) the app says so (peopleStatus /
coverage "unknown") instead of dressing an empty list as complete.
Multi-user proof on the demo site: team "ShipCheck Demo", people[] = 3
with teamNames, source "twg+jira" (Field 5).
```

## Field 9 — How it was built

```
Atlassian Forge (Custom UI, React + Vite frontend, Node.js 24 runtime), Jira
REST API, Teamwork Graph (curated GraphQL), Rovo agent + MCP. The scoring
model is a plain published formula in src/scoring.js — no black box.
Scores and project settings persist in Forge KVS (storage:app scope); a
drift trigger re-scores issues on change or comment; the panel renders a dependency
graph from the same engine input as the score.
Development was AI-assisted (Muse). Kiro was not used to build ShipCheck.
```

## Field 10 — Video

```
https://www.youtube.com/watch?v=6pYjRI-6gKA
```

Status 11 Dec 2026: the link above is video v11-rev5, Public on YouTube
(2:57, https://www.youtube.com/watch?v=6pYjRI-6gKA). It is the submission video.
Local file: shipcheck-demo-v11-rev5.mp4, 2:57 (177.13 s), 1280x720,
6,835,523 bytes, sha256
c05e3d737280de69b75131e8d241ef85ce86db6dbe2cfa16798fa988b1edbb1a.
v11-rev3 re-uses the v11-rev footage + narration (only the final 5 s end
card was re-cut, 10 Dec 2026): it opens with the problem + live SHIP-1
proof, then live Inspector footage (real Playwright screen recording,
not a terminal session): tools/list, get-readiness SHIP-1 49, what-if
49 → 64, the cut on SBOX-1 executed live 89 → 95 + restore → 89, and the
request-reviewer-approval already-pending result — then the dashboard
+ Reviewer Mode renders (labelled renders from live data), the Admin
Settings card, and the 6 Dec live SEV-1 refusal evidence card. Its end
card pins the round-13 release (8 MCP tools, 17 scopes) — one release
behind live v9.3.1 / 472 tests / 8 tools; v11-rev3 re-cut 10 Dec 2026 to v9.2.2 / 454/454 (138.23 s, 5,406,955 bytes, sha256 e042c581c48e33cb12412080ac96ff703ab2fb2301b499cf82af9f77307ad673; end card visually verified) — uploaded 10 Dec 2026 as a new YouTube video, Public at https://www.youtube.com/watch?v=7Y-Zv_ObdJQ. v11-rev4 FINAL (11 Dec 2026, 143.37 s, 5,708,623 bytes, sha256 ff94fdb4b2ad6d746eeaff30ea47a33f5493ab0b4f492f9ed53779c0b6434484; uploaded 11 Dec 2026, Public at https://www.youtube.com/watch?v=VTYVlZDCbPw) replaces the 98.79–103.06 s DRAFT ONLY slate slot with real stills from live evidence (GovTimeline approval Hasan Asgap at score 49, Confluence publish page 3833858 Verdict 41/100, panel 41 + 1 open PR; browser republish 11 Dec 2026 created a second live report page 3833883 (Generated 2026-12-10T18:06:47.047Z, Verdict 41/100 Not ready), for the rev5 re-cut; PDF export of 3833858: docs/evidence/confluence-publish-3833858-20261210.pdf) and re-cuts the end card to v9.3.1 / 472 tests / HEAD 606a3d0 / deploy 48591970257 (end card + new stills visually verified from frames by parent; stills, not moving footage — no screen recorder; Strict preset segment missing — Settings panel did not render, honest gap for retry).
Honest limits: v11-rev2's narration still says "Seven tools" while the
end card says 8 MCP tools; it shows no round-13 upgrade footage (blast
radius panel, Confluence Go/No-Go publish, GovTimeline, 8th tool); and
the MCP clip is raw Inspector JSON, not a real agent call (round-17
judge, 10 Dec 2026). All three are fixed in v11-rev3 and carried into v11-rev4 FINAL — clean re-record (v9.2.0 era)
with "Eight tools" narration (end card re-cut to v9.3.1 / 472 tests / HEAD 606a3d0 / deploy 48591970257 — uploaded 11 Dec 2026, Public at https://www.youtube.com/watch?v=VTYVlZDCbPw), a real agent MCP session, and
new-feature cards (blast radius, Confluence publish, GovTimeline,
policy presets); v11-rev3 stays Public at https://www.youtube.com/watch?v=7Y-Zv_ObdJQ; v10
(2:24, https://youtu.be/f0OnC0LuEn8) is the fallback. The live scores shown (SHIP-1 49, what-if 49 → 64)
are unchanged. v9 (3:09, https://youtu.be/Far7POpOAdc) stays Public as
the previous version; v8 (3:39, https://youtu.be/DDan8bwMN2Q — its title
names the v7.3 release because it is a recut of v7.3 footage) stays
Public before it; v7 (2:23, https://youtu.be/3HfhfdXQhaU) stays Public
before that.

## Field 11 — Links

- Source (public): https://github.com/HasanAsgap/shipcheck
- Installation link (Sharing with anyone, product Jira; obtained 29 Nov 2026
  15:35 WIB; re-verified 1 Dec 2026 — resolves to the Atlassian login page;
  a full install can only be tested in a browser with a logged-in account):
  https://developer.atlassian.com/console/install/cc9d2c11-d724-4221-b7a9-6d7ff4a09686?signature=AYABeNeizvNcIAvIwTVD7tmsFXMAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB8OwMalr%2F2HUuFX7rRsZ3dwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLLbCjgr97r9t%2Fp3LgIBEIA7sG%2BiYgVLezvH%2F0BKZct5ilcPARXwH1oSdZMYMtahUGkLhUMM3j2AI8TQjRItvWplPC8tjODZnpSOSMsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH7IgIfmXL6tG7oSDGCDYCNAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM%2BsUnXzQXKG3qNgUUAgEQgDsrGR7Pe3So%2ByTupI88qP2cLHlvnU6%2FCtgdQTVJDO4%2Fc%2FAx0RmMZ83sUtNdYmLULDBPnzf1p%2B6zGKJBgwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZiEsZY1qHvkclMM%2FrhgF1MAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzgTvbO4Yjgq64MfdwCARCAO0hwGh%2F2jcdvHwc0KTu%2BCFPAg8Frd9Mh6gAHHreG6RQL1naiYQ6VZ3cOj5VTap5gJEeLAW0y0JdrXBn6AgAAAAAMAAAQAAAAAAAAAAAAAAAAADIWHLtr9%2F3borbF9dbRDev%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADILUcmtlrtsB3CrkivKU6Sbm%2B1I9ZjBp5yXDRbZXmyNi%2BLWrIo0VEeiogEwzdFTzobdG2y6XKRpT4sxlzkkfWhaJZ0%3D&product=jira
- App ID: cc9d2c11-d724-4221-b7a9-6d7ff4a09686. Deployed to production
  (deploy package HEAD 508bb32, 11 Dec 2026, deploy run 48611248010,
  `forge lint` clean, deployed v9.3.1; tests 484/484, validator manifest 0 error) +
  installed on Jira and Confluence at
  aldyfitry67.atlassian.net (Jira installation ID
  0a05adf4-55bb-441c-b2f2-39a82475db77).
  Code HEAD 508bb32 (deployed code, 11 Dec 2026; deploy run 48611248010 succeeded).
  App ID reconciliation (4 Dec 2026): this is the only app id in the repo.
  It matches manifest.yml (`app.id`,
  ari:cloud:ecosystem::app/cc9d2c11-d724-4221-b7a9-6d7ff4a09686), the
  installation link path above, and the live MCP endpoint
  (https://mcp.atlassian.com/forge/cc9d2c11-d724-4221-b7a9-6d7ff4a09686 —
  verified live 4 Dec 2026: SHIP-1 49, identity "user"). A previous review
  suggested a second id (cc9d2c11-4724-4221-87d9-6f77f4a08661); that id
  appears nowhere in this repo or its workspace — it was a misread. `forge
  deploy` deploys the id from manifest.yml, so the deployed app and the
  install link are the same app.
  MCP live re-verified 5 Dec 2026 post-deploy (round 21 — SHIP-1: 49 Not ready,
  what-if 49 → 64, identity "user", source "twg+jira") — evidence:
  docs/evidence/mcp-live-output-SHIP-1-round21.json +
  docs/evidence/mcp-whatif-SHIP-5-round21.json (the v6 video clip's
  terminal session was recorded 4 Dec 2026, 41.73 s, exit 0 — five
  tools + Bitbucket live; raw session evidence in the v6 build report,
  hidden_files/VIDEO-RECUT-V6-20261204.md).
- Demo site: https://aldyfitry67.atlassian.net

## Verification (what was checked, result)

| Item | Result |
|---|---|
| Official Devpost Codegeist 2026 rules (`/rules`) | Read. Video <5 min public YouTube ✓; installation link required ✓; description + technology-requirement explanation + testing instructions required ✓; category + bonus chosen in the form ✓; 1 Grand + 1 Bonus max ✓; Stage One pass/fail then 5 criteria @20% ✓; deadline 22 Dec 12:00 PT = 23 Dec 03:00 WIB ✓ |
| Kategori | Apps for Software Teams ✓ |
| Bonus | Best app with Atlassian MCP primary ✓; also eligible Best Agents + Teamwork Graph — tick every bonus the form allows (win capped at 1 Grand + 1 Bonus; Field 4/8b/8c) |
| GitHub repo | Public ✓ — root holds the full source: README.md, LICENSE (MIT), src/, static/, docs/, manifest.yml, skills/, skill.md ✓. Deployed build deploy package HEAD 1700112, code HEAD 1700112 |
| License | LICENSE (MIT, HASAN ASGAP) in the repo root ✓ (1,068 bytes) |
| YouTube video | Video v11-rev5 PUBLIC: https://www.youtube.com/watch?v=6pYjRI-6gKA (2:57, 11 Dec 2026) — the submission video (see Field 10). v11-rev4 FINAL stays Public at https://www.youtube.com/watch?v=VTYVlZDCbPw (2:23); v11-rev3 stays Public at https://www.youtube.com/watch?v=7Y-Zv_ObdJQ (2:18); v11-rev2 stays Public at https://www.youtube.com/watch?v=2_v-a10rt14 (1:43); v10 stays Public at https://youtu.be/f0OnC0LuEn8 (2:24); v9 stays Public at https://youtu.be/Far7POpOAdc (3:09); v8 stays Public at https://youtu.be/DDan8bwMN2Q. |
| Video re-cut v11-rev2 | 1:43 (102.61 s), 1280x720, 4,045,930 bytes, sha256 37d74e8c17da48951bd2fcbd170860654557788ca36d1feae10599f9e6a28252 ✓ — live Inspector footage (tools/list, get-readiness 49, what-if 49 → 64, cut executed 89 → 95 + restore → 89) + dashboard/Reviewer renders + 6 Dec live SEV-1 evidence card (see Field 10). End card pins the round-13 release (8 MCP tools, 17 scopes) — one release behind live v9.3.1 / 472 tests; v11-rev3 ("Eight tools" narration, agent MCP session, new-feature cards; end card re-cut 10 Dec 2026 to v9.2.2 / 454/454, 138.23 s, 5,406,955 bytes, sha256 e042c581c48e33cb12412080ac96ff703ab2fb2301b499cf82af9f77307ad673, end card verified) uploaded 10 Dec 2026, Public at https://www.youtube.com/watch?v=7Y-Zv_ObdJQ. v11-rev4 draft rendered 10 Dec 2026 (134.83 s, 5,390,611 bytes, sha256 cec06fca463ab4d8c5eb85705179ece316cbbf080c62371d0203ca20870881f0; end card v9.3.0 / 470 tests, HEAD 23c51b1, run 48575706956; u2014 fix, real agent session, blast-radius + presets footage, GovTimeline/Publish slot pending) — NEVER uploaded (still contains the DRAFT ONLY slate at 98.79–103.06 s). v11-rev4 FINAL rendered 11 Dec 2026 (143.37 s, 5,708,623 bytes, sha256 ff94fdb4b2ad6d746eeaff30ea47a33f5493ab0b4f492f9ed53779c0b6434484; end card v9.3.1 / 472 tests / HEAD 606a3d0 / deploy 48591970257; slate slot replaced by real stills: GovTimeline 49 + Publish 3833858 + panel 41) — uploaded 11 Dec 2026, Public at https://www.youtube.com/watch?v=VTYVlZDCbPw — the submission video. v10 (2:24, 144.47 s, sha256 0262dff5d85c5e8150dec0889b2a08dd54d81ef84bb9b58838a50ac203b8f8fb, verified 7 Dec 00:04 WIB: 10/10 sampled frames, no blank frame, every beat legible) stays Public at https://youtu.be/f0OnC0LuEn8 as the fallback. Era note: v10 pins the v8.3 release (351 tests passing, 7 MCP tools) + SBOX-1 89-era footage — live is v9.3.1 / 472 tests / 8 tools, SBOX-1 74 since 10 Dec (round 39); the live scores shown (SHIP-1 49, what-if 49 → 64) are unchanged. |
| MCP live (SHIP-1) | 5 Dec 2026 post-deploy (round 22): 6/6 tools, isError false; get-readiness SHIP-1 49 Not ready, source "twg+jira", identity "user", 4 findings (1 open blocker, due date passed 2026-11-20, 2 of 3 children open, no test evidence) + structured findings (4 entries, first id open-blockers); list-blockers full contract (SHIP-5, Backlog, Highest, real URL); what-if SHIP-5 49 → 64 (+15), gate cleared; get-release-readiness roll-up: "Unreleased" worstScore 49 Not ready, epics ["SHIP-1"]; request-reviewer-approval guard refused with the "not enabled" error (Reviewer off for SHIP — no comment posted, no request stored). Evidence: docs/evidence/mcp-live-output-SHIP-1-round22.json + docs/evidence/mcp-whatif-SHIP-5-round22.json + docs/evidence/mcp-runbook-proof-round19.json (SBOX-33 95 → 87, −8 stale-runbook, SLA 1 hour — round 19, still the latest −8 proof). Round 23 post-deploy: get-readiness SHIP-1 49 / SBOX-1 89 / SBOX-12 37 / SBOX-35 65, identity "user", source "twg+jira"; new reviewer + gateMode fields read {enabled:false, source:"defaults"} for SBOX though the panel shows Reviewer ON — the KVS partition proven live; the property mirror lands on the next toggle save. Round 24 post-deploy: same four baselines; the re-save under the prior release warned the mirror PUT failed asUser ("Authentication Required") — fixed in the following release by an asApp fallback on throw; the happy path still waited on the re-save under that release. Evidence round 24: docs/evidence/mcp-live-output-SHIP-1-round24.json + docs/evidence/mcp-live-output-SBOX-1-round24.json + docs/evidence/mcp-live-output-SBOX-12-round24.json + docs/evidence/mcp-live-output-SBOX-35-round24.json. Round 25 post-deploy: same four baselines; the re-save under the prior release warned the mirror PUT failed (401) — fixed in the following release by a jiraPut fallback on asUser HTTP 401 + a browser-session mirror + identity-named failures; the happy path still waits on the re-save under that release. Evidence round 25: docs/evidence/mcp-live-output-SHIP-1-round25.json + docs/evidence/mcp-live-output-SBOX-1-round25.json + docs/evidence/mcp-live-output-SBOX-12-round25.json + docs/evidence/mcp-live-output-SBOX-35-round25.json. Round 26 post-deploy: same four baselines; the re-save under v7.8.0 landed the mirror with NO warning — reviewer:{enabled:true,source:"property"} for SBOX-1/SBOX-12/SBOX-35; root cause proven: Set project property needs `manage:jira-project` (scope added, 16 scopes). Happy path PASSED: --request SBOX-35 → status "requested", reviewer Hasan Asgap, score 65 "At risk", commentId 10036, [verify] PASSED; the ADF comment is confirmed on SBOX-35, BUT the GovTimeline showed no approval-requested event and the panel said "No second-person approval recorded" — the request record + gov event live in MCP's KVS partition (fix round 27). Evidence round 26: docs/evidence/mcp-live-output-SHIP-1-round26.json + docs/evidence/mcp-live-output-SBOX-1-round26.json + docs/evidence/mcp-live-output-SBOX-12-round26.json + docs/evidence/mcp-live-output-SBOX-35-round26.json + docs/evidence/mcp-request-live-round26.json (the --request response: status "requested", commentId 10036). Round 27 post-deploy: same baselines (SHIP-1 49, SBOX-1 89, SBOX-12 37; SBOX-35/36 deleted); the happy-path --request SBOX-37 PASSED (status "requested", reviewer Hasan Asgap, score 65 "At risk", commentId 10037, mirror {ok:true, via:"user"}); the GovTimeline NOW shows "Approval requested — 5/12/2026, 06.51.12 — Requested from Hasan Asgap at score 65" and the panel shows "Approval requested from Hasan Asgap … awaiting their approval" (browser-verified) — the round-27 fix (mirror the request to the issue property `shipcheck-approval-request` + synthesize the timeline event) closes the round-26 gap; the request still never approves anything by itself. Evidence round 27: docs/evidence/mcp-live-output-SHIP-1-round27.json + docs/evidence/mcp-live-output-SBOX-1-round27.json + docs/evidence/mcp-live-output-SBOX-12-round27.json + docs/evidence/mcp-whatif-SHIP-5-round27.json + docs/evidence/mcp-request-live-round27.json (the --request response: status "requested", commentId 10037, mirror ok:true via "user"). §9d multi-user (5 Dec, same deploy): disposable epic SBOX-39 (65 "At risk", team "ShipCheck Demo" of 3) — get-readiness people[] = 3 with teamNames ["ShipCheck Demo"], source "twg+jira"; "Who to ask" shows a real second reviewer from both test users' views; --request to Test User 1 → status "requested", commentId 10038, selfRequest false, mirror ok; GovTimeline + panel show "Approval requested from Test User 1 at score 65" (11.30.54); cleanup done, baselines intact. Honest limit: the two other members are test accounts (aldyfitry67+test1/2@gmail.com), not colleagues; TWG multi-user reads do not work on the clean-test site. Evidence: docs/evidence/mcp-live-output-SBOX-39-9d.json + docs/evidence/mcp-request-live-9d.json. Evidence: docs/evidence/mcp-live-output-SHIP-1-round23.json + docs/evidence/mcp-live-output-SBOX-1-round23.json + docs/evidence/mcp-live-output-SBOX-12-round23.json + docs/evidence/mcp-live-output-SBOX-35-round23.json |
| Manifest `app:` single | `grep -c '^app:'` = 1, YAML parse with duplicate-key detection passes, manifest validator 0 errors, `forge lint` green in CI ✓ |
| Submit deadline | Confirmed from the official rules https://codegeist2026.devpost.com/rules (read 3 Dec 2026 13:38 UTC): Submission Period closes **Tuesday 22 Dec 2026 12:00 PT = 23 Dec 2026 03:00 WIB** ✓. Judging 5 Jan–3 Feb 2027; winners ~15 Feb 2027 |
| Live visual evidence | 3 live Jira screenshots (PDF) 3 Dec 18:30 WIB ✓ — SHIP-1 panel (39 Not ready + NO-GO banner), SHIP-5 issue, SHIP board (Backlog 4, Done 1). Additional 3 Dec 18:48–18:49 WIB: SHIP-1 panel (39) + SHIP-5 page after click ✓. Live panel 3 Dec 22:46 WIB: score 49, Score history 39 → 49, dependency graph + node clicks, ProjectSettings card, what-if pre-link 39-era — browser-verified 5/5 ✓. (Screenshots live in the project workspace, not in this repo.) |
| Installation link | Field 11 link re-verified 3 Dec 2026 13:40 UTC: resolves to the Atlassian login page ("Log in to continue"), not a 404/dead link; signature still accepted ✓. Full install not yet re-tested in a browser session. |
| App deploy | Production, deploy package HEAD 508bb32, 11 Dec 2026 (deploy run 48611248010, success — `forge lint` clean, deployed v9.3.1) ✓ + MCP live verified post-deploy in round 23 (SHIP-1 49, SBOX-1 89, SBOX-12 37, SBOX-35 65, identity "user", source "twg+jira"; reviewer + gateMode diagnostic fields) ✓. Unit tests green in CI (code PR #113 run 47711535548 green); zip built from tarball main HEAD b98471f: 161 entries, sha256 2cc4790534ae8bec65de93dd75068839b17e68f27bc57e45f674209d50b0bc0f, 0 build/ or node_modules entries ✓. PR #1 MERGED, read live via the GitHub API (never deducted) ✓. Evidence round 19: `docs/evidence/mcp-live-output-SHIP-1-round19.json`, `mcp-whatif-SHIP-5-round19.json`, `mcp-runbook-proof-round19.json` (SBOX-33 95 → 87, −8) ✓. Round 19 fix: configurable runbook SLA (1 hour – 90 days) + LIVE −8 proof + Admin Setup Status card (6 checks) + TWG reviewer suggestions ✓. Round 20 fix: GovTimeline in-panel + Setup last-run formatter (no more "[object Object]") + gate-mode re-check + Source label ✓. Round 21 fix: audit-comment dedupe signature now carries createdAt (identical Note decisions no longer swallowed — the 01:59 WIB comment loss fixed) + ReviewerPanel off-card with Who-to-ask + people teamsOk ("not in any team") + Setup optimistic mode with bounded re-check ✓. Evidence round 20: `docs/evidence/mcp-live-output-SHIP-1-round20.json`, `mcp-whatif-SHIP-5-round20.json` ✓. Evidence round 21: `docs/evidence/mcp-live-output-SHIP-1-round21.json`, `mcp-live-output-SBOX-1-round21.json`, `mcp-live-output-SBOX-12-round21.json`, `mcp-whatif-SHIP-5-round21.json` ✓. Round 22 fix: write-back MCP tool request-reviewer-approval (guarded — Reviewer Mode must be enabled, the assignee can never be the reviewer, the request never approves by itself) + structured findings[] in get-readiness + actionVerb allowlist in the manifest validator (deploy run 47425979931 failed `forge lint` on POST → CREATE) ✓. Evidence round 22: `docs/evidence/mcp-live-output-SHIP-1-round22.json`, `mcp-whatif-SHIP-5-round22.json` ✓. Round 23 fix: Reviewer flag mirrored to the Jira project property `shipcheck-reviewer` (KVS is per-install — MCP read the flag as OFF while the panel showed ON) + get-readiness carries reviewer + gateMode with source ✓. Evidence round 23: `docs/evidence/mcp-live-output-SHIP-1-round23.json`, `mcp-live-output-SBOX-1-round23.json`, `mcp-live-output-SBOX-12-round23.json`, `mcp-live-output-SBOX-35-round23.json` ✓. Round 25 fix: jiraPut falls back on asUser HTTP 401 (not only on throw) + settings page mirrors from the browser session via requestJira + failures name the identity (401 as app) ✓. Evidence round 25: `docs/evidence/mcp-live-output-SHIP-1-round25.json`, `mcp-live-output-SBOX-1-round25.json`, `mcp-live-output-SBOX-12-round25.json`, `mcp-live-output-SBOX-35-round25.json` ✓. Round 26 fix: manifest gains `manage:jira-project` (16 scopes) — Set project property 401s without it; the mirror lands on re-save with no warning, reviewer:{enabled:true,source:"property"}; happy path --request SBOX-35 PASSED (score 65, commentId 10036) but the GovTimeline/panel missed the request — the record lives in MCP's KVS partition (fix round 27) ✓. Evidence round 26: `docs/evidence/mcp-live-output-SHIP-1-round26.json`, `mcp-live-output-SBOX-1-round26.json`, `mcp-live-output-SBOX-12-round26.json`, `mcp-live-output-SBOX-35-round26.json` ✓. Round 27 fix: requestApproval mirrors the pending request to the issue property `shipcheck-approval-request` (best-effort, reported as `mirror`) + `readApprovalRequest` (KVS → property → null) + `synthesizeRequestEvents` in govlog.js — the GovTimeline now shows the approval request and the panel shows the pending request (browser-verified on SBOX-37: commentId 10037, mirror ok:true via "user"); guard still fail-CLOSED, the request never approves by itself ✓. Evidence round 27: `docs/evidence/mcp-live-output-SHIP-1-round27.json`, `mcp-live-output-SBOX-1-round27.json`, `mcp-live-output-SBOX-12-round27.json`, `mcp-whatif-SHIP-5-round27.json`, `mcp-request-live-round27.json` ✓. Round 28 post-deploy: MCP live verified (same four baselines; evidence `docs/evidence/mcp-live-output-*-round28.json` + `mcp-whatif-SHIP-5-round28.json`) ✓. Round 35 post-deploy: MCP round 35 PASSED under v8.5.0 (8/8 tools live, incl. create-refinement-subtask dry-run; coverage live 5 rows + peopleStatus live on SBOX-1; evidence docs/evidence/mcp-*-round35.json) ✓. Round 36 (10 Dec 2026): MCP round 36 PASSED under the round-13 release (8/8 tools live; SHIP-1 49, what-if 49 → 64, SBOX-1 81, SBOX-12 37; guard refuses --request on SHIP-1; cut preview dry-run 81 → 95; subtask preview dry-run; blastRadius live in get-readiness, 1 row; evidence docs/evidence/mcp-*-round36.json; verifier mcp-client/mcp-verify-round36.mjs) ✓. Round 37 (10 Dec 2026): MCP round 37 PASSED under v9.1.0 (8/8 tools live; SHIP-1 49, what-if 49 → 64, SBOX-1 81, SBOX-12 37; guard refuses --request on SHIP-1; cut preview dry-run 81 → 95; subtask preview dry-run; evidence docs/evidence/mcp-*-round37.json; verifier mcp-client/mcp-verify-round37.mjs) ✓. Publish-resolver fix (10 Dec 2026): live Publish failed 6x because linked Confluence pages carried non-canonical URLs (display/tiny) the parser could not read — fixed by URL-form parsing + v2 title lookup (no new scope) + per-page publish-error diagnosis; deployed as v9.2.0 (HEAD d54e67f, run 48384527747). Round 38 (10 Dec 2026): MCP round 38 PASSED under v9.2.0 (8/8 tools live; SHIP-1 49, what-if 49 → 64, SBOX-1 81, SBOX-12 37; guard refuses --request on SHIP-1; cut preview dry-run 81 → 95; subtask preview dry-run; evidence docs/evidence/mcp-*-round38.json; verifier mcp-client/mcp-verify-round38.mjs) — live proof for the publish fix: all 3 pages linked to SHIP-1 read spaceIdKnown true (linkKind viewpage, fetchStatus ok), so the resolver finds a publish space where 6 browser clicks failed before; the browser Publish click itself is still pending as the final confirmation ✓. Publish HTTP 0 fix (10 Dec 2026): the live Publish click (02:29 WIB) failed with "Confluence refused the page (HTTP 0)" — the POST itself threw "Disallowing path manipulation attempt" (route`${path}` with the whole path as one interpolation; the GET path already knew this, 3 Dec 2026); fixed with assumeTrustedRoute + namespace @forge/api import + the underlying error now surfaces on status 0; 452 tests, deployed as v9.2.1 (HEAD c56b9a2, run 48387466550) ✓. Report-link fix (10 Dec 2026): the Confluence v2 API returns `_links.webui` without the `/wiki/` prefix, so the panel's "Open the report" link opened a Jira dead-link page instead of the live report — fixed at the source by normalizing webui in `createReportPage` (already `/wiki/` stays, absolute gains `/wiki`, relative gains `/wiki/`, empty/non-string becomes null; no resolver or panel change); 454/454 tests, deployed as v9.2.2 (HEAD 7c950de, run 48489527358) ✓. SBOX-1 moved 89 → 81 by the calendar (due-soon −8 within 3 days of the 2026-12-10 due date), then 81 → 74 on 10 Dec (due date passed: due-soon −8 dropped, due-overdue −15 fired), not the code. Fix round 19 (10 Dec 2026): configurable scoring weights — all 14 deduction weights tunable per project (was 6) + SEV-1 hard gate (config `sevHardGate`, default off, Strict preset → sev1; gate forces band Not ready, score unchanged) + approval display-name fixes (caller lookup + 'the reviewer' fallback + mention text; no raw accountId); 470 tests, deployed as v9.3.0 (HEAD 23c51b1, run 48575706956). Round 39 post-deploy: MCP round 39 PASSED under v9.3.0 (8/8 tools live; SHIP-1 49, what-if 49 → 64, SBOX-1 74, SBOX-12 37; no sev gate by default; no-arg --request correctly refuses 'No one to ask' on the single-user site; explicit --request SBOX-1 returns already-pending, reviewer Test User 1, commentId 10075; cut preview dry-run 74 → 80; subtask preview dry-run; evidence docs/evidence/mcp-*-round39.json; verifier mcp-client/mcp-verify-round39.mjs). Publish-title fix (10 Dec 2026): report title now carries a UTC HH:MM stamp — the 10 Dec duplicate-title HTTP 400 is fixed at the source; 472 tests, deployed as v9.3.1 (HEAD 1700112, run 48591970257) ✓. Fix round 20 (11 Dec 2026): no-arg --request pending-check ordering + blocker components in blast radius; 484/484 tests, deployed as (HEAD 508bb32, run 48611248010). Round 40 post-deploy: MCP round 40 PASSED under v9.3.1 live (8/8 tools; SHIP-1 41, what-if 41 → 56, SBOX-1 74, SBOX-12 37; evidence docs/evidence/mcp-*-round40.json; verifier mcp-client/mcp-verify-round40.mjs). Browser republish 11 Dec 2026: new Confluence report page 3833883 (Generated 2026-12-10T18:06:47.047Z, Verdict 41/100 Not ready) ✓. |
| Manifest `rovo:mcp` | Present: key `shipcheck-mcp`, 8 tools (get-readiness, list-blockers, list-missing-context, simulate-what-if, get-release-readiness, request-reviewer-approval, cut-open-children-to-version, create-refinement-subtask) ✓ + `rovo:skill` module (skills/shipcheck-readiness/) ✓ + `jira:workflowValidator` module (shipcheck-ship-gate, warn/note/block, fail-open) ✓ — the validator must be added to the Done transition by a project admin (Field 7 step 1c); it does not attach itself. Response shape verified LIVE via the MCP client 4 Dec 2026 ✓ |
| Name/email | HASAN ASGAP / aldyfitry67@gmail.com in every field ✓. No other name or email in this draft ✓ |
