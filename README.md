# ShipCheck — Release Confidence for Jira

**Codegeist 2026 — Apps for Software Teams · Bonus primary: Best app with Atlassian MCP**
(Bonus entered: Best app with Atlassian MCP. See docs/DEVPOST-FINAL.md.)

ShipCheck answers one question on every Jira epic: **is this ready to ship, and
what is still blocking it?** It shows a 0–100 release-confidence score plus a
checklist of what is missing, right where the work lives. Unlike a score that
only warns, the gate **enforces** the verdict: one open critical blocker forces
NO-GO whatever the score, and a second-person approval expires the moment a new
critical blocker appears or the score drops.

## Try it in 30 seconds (judges)

1. **No install:** open the playground —
   https://hasanasgap.github.io/shipcheck/playground/ — it runs the exact
   `src/scoring.js` engine. Defaults mirror live epic SHIP-1: **41, Not
   ready**, hard gate on the Highest blocker. Click "Blocker resolved"
   → **56, At risk**, gate clears. Strict re-scores the same evidence to
   0, Hotfix to 63; presets re-weight evidence but never waive the gate.
2. **Live Jira + MCP:** install from the distribution link in the Devpost
   submission. On the demo site, epic SHIP-1 reads 41/100 Not ready with
   a NO-GO banner naming blocker SHIP-5; the what-if reads 41 → 56. On
   your own clean site, seed the 2-epic demo in one command
   (`npm run seed`, `--dry-run` previews every call; see
   `docs/DEMO-SEED.md`), then connect any MCP client and call
   `get-readiness` / `simulate-what-if` — eight tools total (five reads,
   three guarded writes with dry-run preview), same engine, same numbers
   as the panel.
3. **Repo checks, no login:** `npm test` (485/485 on main; deployed build
   484/484) and `npm run validate` (0 errors).

## Who it is for

Release managers, tech leads and product owners running a release train in Jira.
Instead of a go/no-go meeting built on gut feel, they open the epic and see the
evidence: open blockers, unreviewed pull requests, stale decision docs, an
overloaded owner, an overdue date — each named with its evidence and a next action.

## How the score works

Start at 100, deduct for each risk. Every deduction is capped so no single
signal can zero the score alone. Bands: **≥80 Ready · 50–79 At risk · <50 Not ready**.

| Signal | Deduction |
|---|---|
| Open blocker (linked "is blocked by"), each | −15 (cap −45) |
| Share of child issues still open | up to −20, scaled by the open fraction |
| Open, unapproved pull request, each | −8 (cap −24) |
| Pull request with failing checks, each | −10 (cap −20); PRs total cap −30 |
| Due date passed | −15 |
| Due within 3 days while work is still open | −8 |
| No linked Confluence decision/spec page | −10 |
| Newest linked page not updated in 180 days | −8 |
| No test evidence (no test/QA child issue or page) | −8 |
| Assignee with >8 open items, each | −5 (cap −10) |
| No activity in 14 days while work is open | −5 |
| Open SEV-1/2 incident colliding with this release, each | −10 (cap −20) |
| 2+ colliding SEV-1/2 incidents sharing one component or label | −5, once |
| Newest linked runbook page older than the runbook-freshness SLA (default 90 days, configurable 1 hour–90 days) | −8 |
| Linked runbook page with no rollback section | −4 |

The full model lives in `src/scoring.js` (pure function, unit-tested) — no
hidden weights, no black box. It costs $0 in LLM calls: no model is
invoked anywhere in the scoring path, so the score never changes between
checks and judging never burns a developer's AI budget. A finding always
names its evidence and the next action, e.g. "Resolve SHIP-5 before shipping."

**Hard gates — "gates, not vibes".** A gate never changes the numeric score;
it decides the band, and is reported separately (`gates` in the output) so the
panel and MCP can show *why* the release is a NO-GO:

| Gate | Effect |
|---|---|
| 1+ open blocker, priority Highest/Critical | Band forced to **Not ready**, whatever the score |
| 1+ open blocker, any other priority | Band capped at **At risk** (can never be Ready) |
| SEV-1 hard gate on (`sevHardGate: sev1`, the Strict preset) + 1+ colliding SEV-1 incident | Band forced to **Not ready**, whatever the score |
| SEV-1 hard gate on (`sevHardGate: sev1-sev2`) + 1+ colliding SEV-1/2 incident | Band forced to **Not ready**, whatever the score |

The SEV-1 hard gate is off by default (`sevHardGate: off`): SEV incidents
then only deduct points. Like every gate it never changes the numeric score —
it only forces the band and is reported separately in `gates`. The
runbook-freshness SLA defaults to 2160 hours (90 days) and is configurable
per project from 1 hour to 2160 hours (presets 1 h / 1 d / 7 d / 30 d / 90 d);
no runbook linked at all is reported as unknown, not a deduction.

**What-if simulation.** `simulateWhatIf(input, assumptions)` in
`src/scoring.js` re-runs the same engine on assumed fixes — resolve
blockers, close children, approve PRs, fix failing checks, link a fresh
decision page, add test evidence — and returns the score and band before
and after plus the delta. Verified live on real Jira data: SHIP-1 goes
41 → 56 (+15, Not ready → At risk) by resolving the Highest blocker
SHIP-5, and the critical-blocker gate clears. (Live baseline updated 11 Dec 2026: 49 → 64 was the reading before PR #120 was linked, 10 Dec 22:33 WIB.) (Before the Confluence
decision page was linked, 3 Dec 2026, the same simulation read the
pre-link baseline — the +15 blocker deduction is unchanged; the +10 is
the decision page.)
Exposed as the MCP tool `simulate-what-if`, and as an interactive preview
in the issue panel (toggle per blocker/PR — see below).

**Score history & trends.** Every readiness computation snapshots the
score to Forge KVS (`src/history.js` — only when the score/band changes
or >24 h have passed, last 20 kept); the panel's "Score history" surface (component `TrendPanel`) shows the
last 10 snapshots with a getting-better/getting-worse narrative, served by
a `getScoreHistory` resolver. Shipped 3 Dec 2026.

## Architecture (text diagram)

```
Jira issue panel / project page (Custom UI, React + Vite)
        │  invoke('getReadiness' / 'getProjectReadiness')
        ▼
Forge resolver (src/index.js + src/actions.js)
        │
        ├─► src/jira.js — Jira REST (asUser first, asApp only for the
        │   system trigger, which has no user): issue, children (JQL
        │   parent=/Epic Link), blockers (issuelinks), PRs (GitHub + Bitbucket API
        │   via the issue's remote link — dev-status is never called:
        │   it 401s for every Forge token, see Known limits),
        │   Confluence pages (remotelink + content API for freshness),
        │   JQL assignee counts. Reads report `identity: "user"` when
        │   served as the viewer, so the panel only ever shows what
        │   the viewer is allowed to see.
        │
        ├─► src/validator.js + src/riskcache.js — the ship-gate
        │   workflowValidator: per-project warn/note/block mode (project
        │   property `shipcheck-ship-gate`, default warn); block mode
        │   refuses the Done transition while a Highest/Critical
        │   blocker is open. Enforces an add-only risk cache (a
        │   blocker leaves the cache only on positive evidence of
        │   Done; entries expire after 24 h) and fails open on any
        │   error, so a bad day never blocks a release.
        │
        └─► src/twg.js — Teamwork Graph (asUser, curated GraphQL only):
            assigned work per assignee (overload), comments, linked goals.
            Never throws: on any TWG failure the score falls back to Jira data
            alone and says so ("jira-only" source + notes).
        │
        ▼
src/scoring.js — computeReadiness(input) → { score, band, gates, findings, breakdown }

The Atlassian MCP server
exposes the same eight tools: get-readiness, list-blockers,
list-missing-context, simulate-what-if, get-release-readiness,
request-reviewer-approval, cut-open-children-to-version,
create-refinement-subtask — the last three write:
request-reviewer-approval asks a second person to review the release
and posts the request as a comment on the epic; it never approves
anything by itself. cut-open-children-to-version moves an epic's open
children to a fixVersion and re-scores live (dry run first, confirm to
execute). create-refinement-subtask creates a real refinement sub-task
per selected open blocker or open child (dry-run preview first,
confirm to execute; the live score can drop, and the preview says so).
```

Teamwork Graph is an optional enrichment layer, not the core of the score:
it adds teams, comments, goals, assignee workload and reviewer suggestions —
display only, never scored — on top of the Jira data that produces the score.
The panel still renders a full score without it (Jira-only fallback), so
judges can test the app on a site without a paid Teamwork Graph plan. Honest limit:
Teamwork Graph multi-user reads do not work on the clean-test site, so team
and reviewer context may read as unknown there rather than empty.

## What is in this repo

| Path | What it is |
|---|---|
| `manifest.yml` | Modules and scopes. App id is the real registered id `cc9d2c11-d724-4221-b7a9-6d7ff4a09686` (registered 29 Nov 2026). |
| `src/index.js` | Forge resolvers (Custom UI: getReadiness, getProjectReadiness, getScoreHistory) |
| `src/actions.js` | 8 MCP action handlers — 5 reads + 3 guarded writes (`requestReviewerApprovalAction` + `cutChildrenToVersionAction` + `createRefinementAction`; no `@forge/resolver` default import; `makeResolver`) |
| `src/history.js` + `src/history.test.js` | KVS score snapshots (dedup, last 20) + 7 tests |
| `skills/shipcheck-readiness/SKILL.md` | Agent skill module for coding agents (8 tools, gates, grounding rules) |
| `src/jira.js` | Jira/Confluence data layer (asUser-first reads, parallel dashboard, 60 s cache) |
| `src/validator.js` + `src/riskcache.js` + `src/validator.test.js` + `src/riskcache.test.js` | Ship-gate workflowValidator + add-only risk cache + 20 tests |
| `src/twg.js` | Teamwork Graph client (curated queries, paging, retry) |
| `src/scoring.js` + `src/scoring.test.js` | Scoring engine (incl. hard gates + what-if) + 30 unit tests (incl. the SHIP-1 baseline 49 / what-if 49 → 64 test cases from the 4–5 Dec 2026 live runs / PR-deduction cases) |
| `src/urls.js` + `src/urls.test.js` | Pure URL helpers (Jira deep links) + 7 unit tests |
| `src/trigger.js` + `src/trigger.test.js` | Drift trigger (re-score on issue change + comment) + 4 tests |
| `.github/workflows/test.yml` | CI: unit tests + manifest validator on every push/PR (GitHub Actions) |
| `static/shipcheck/` | React frontend (Vite). Score gauge, checklist, dashboard table, clearly-labelled demo mode, WhatIfPanel (interactive what-if preview), TrendPanel (score history) |
| `prompts/prompt.md` | Agent prompt |
| `scripts/validate-manifest.mjs` | Local structural check (stand-in for `forge lint`, which needs login) |
| `docs/DEMO-SEED.md` | How to build the 2-epic demo project in minutes |
| `docs/VIDEO-SCRIPT.md` | Full demo-video script + re-cut addenda; submitted video v11-rev3 (2:18, limit <5 min; v11-rev5 2:57 is a later alternate cut) — outline in README.md "Video v9 outline" (v9, 3:09, remains Public at https://youtu.be/Far7POpOAdc) |
| `docs/DEVPOST-FINAL.md` | Submission text: title, description, testing instructions |
| `scripts/seed-demo.mjs` | Seeds the SHIP demo project via Jira/Confluence REST (`npm run seed`, `--dry-run` to preview) |

## Try it without installing — playground

**Live, 30 seconds, no install, no account:
https://hasanasgap.github.io/shipcheck/playground/**

`playground/index.html` runs the exact scoring engine (`src/scoring.js`)
in the browser: policy preset toggle (Strict / Standard / Hotfix), sliders
for blockers, open children, PRs, SEV incidents, due date, decision page
and test evidence, with live gauge, band, hard gates, findings and
one-click what-if fixes. Defaults mirror live SHIP-1 under Standard
(41, Not ready, hard gate; resolving the blocker → 56, At risk; Strict
re-scores the same evidence to 0, Hotfix to 63). No network calls, no LLM.
Locally: serve the repo root with any static server and open `/playground/`.

## Run the checks (no login needed)

```bash
export XDG_CONFIG_HOME=/tmp/forge-config   # VM workaround, see below
npm install
npm test          # 485 unit tests (incl. executable what-if cut + release-scope rules, gate override reason, SEV incidents, runbook freshness + configurable runbook SLA, TWG people + reviewer suggestions, Reviewer mode, auto audit comment, verdict-first async audit, audit-comment dedupe, property unwrap, Confluence v2 page read, Admin Setup Status, governance timeline, approval-request write-back, policy presets (Strict/Standard/Hotfix), approval display names (no raw accountId), Confluence publish-space resolution (display/tiny/viewpage URLs + title lookup), Confluence publish HTTP 0 fix (assumeTrustedRoute instead of route`${path}`)), scoring engine + URL helpers + KVS history + PR-read guardrail + drift trigger + ship-gate validator + risk cache + live SHIP-1 baseline + GitHub-API + Bitbucket-API PR read + MCP release roll-up + KVS key isolation + note gate mode + 14 tunable weights + SEV-1 hard gate + approval display-name resolution + no-arg --request pending-check ordering + blocker components for blast radius
npm run validate  # manifest structure + cross-references + forge lint rules (function key ≤23, action description ≤255, skill documents every tool, actionVerb allowlist)
cd static/shipcheck && npm install && npm run build   # frontend → static/shipcheck/build
```

## Install / test on a real site — DEPLOYED, deploy package HEAD 508bb32 (11 Dec 2026)

> **Status 11 Dec 2026:** deployed to production (deploy package HEAD
> 508bb32, deploy run 48611248010, `forge lint` clean, deployed v9.3.1) and installed on
> Jira + Confluence at https://aldyfitry67.atlassian.net. Installation
> link exists (see docs/DEVPOST-FINAL.md Field 11) and was re-verified
> live 3 Dec 2026 (resolves to the Atlassian login page, not a 404).
> Live baseline (re-verified 16 Dec 2026): SHIP-1 scores 41 Not ready,
> what-if 41 → 56 (+15) by resolving SHIP-5, hard gate clears.
> MCP live 8/8 tools (5 reads + 3 guarded writes), fresh verify PASSED
> 16 Dec 2026 against deployed v9.3.1 — panel 41 = MCP 41, identical
> gate; evidence in `docs/evidence/*round41.json` (refreshed 16 Dec,
> commit dbf0de8).
> Unit tests: deployed build (HEAD 508bb32) 484/484; current main
> 485/485 (one post-deploy test added, not yet deployed),
> manifest validator 0 errors, `forge lint` green in CI. Round 22: write-back MCP
> tool request-reviewer-approval (guarded — it asks a second person to review,
> never approves by itself) + structured findings[] in get-readiness.
> Round 23: the Reviewer flag is mirrored to the Jira project property
> `shipcheck-reviewer` so MCP reads it (KVS is per-install — the panel
> showed ON while MCP read OFF); get-readiness now carries `reviewer` +
> `gateMode` with their source.
> Round 19: configurable
> runbook SLA (1 hour – 90 days) with a LIVE −8 proof (SBOX-33 95 → 87 when its
> runbook passed the 1-hour SLA) + Admin Setup Status card (6 checks) + Teamwork
> Graph reviewer suggestions ("Who to ask"). Demo video
> (2:18) is Public on YouTube: https://www.youtube.com/watch?v=7Y-Zv_ObdJQ Fix round 11: the validator
> attachment is now explicit everywhere (install step 5 below,
> docs/JUDGES.md §9, Field 7 step 1c) and the settings page shows the
> validator's last-run status — the 4 Dec 2026 live transition test
> failed to block because the validator was never attached to a
> workflow transition (diagnosed in docs/JUDGES.md §9); the re-test
> WITH the attach step is still open (parent, browser). `forge lint` runs in
> CI on every deploy (latest run green); a local run needs Forge login.

1. **Forge login** — in a browser: `forge login` (or set `FORGE_EMAIL` +
   `FORGE_API_TOKEN`, Atlassian API token from id.atlassian.com). Never put a
   token in a file or chat; use Secure Vault. In this VM also run first:
   `export XDG_CONFIG_HOME=/tmp/forge-config && forge settings set usage-analytics false --non-interactive`
   (plain `forge` fails with `EPERM chown .../.config/...` here).
2. **Real app id** — already registered: `cc9d2c11-d724-4221-b7a9-6d7ff4a09686`,
   baked into `manifest.yml`. Do NOT re-register (re-registering disconnects
   the deployed app); `forge register` is guarded in `.github/workflows/deploy.yml`.
3. **Dev site** — free Atlassian Cloud developer site (go.atlassian.com/cloud-dev).
   For the Teamwork Graph enrichment path you may need a Standard/Premium
   trial and an **organization admin** to install, because
   graph scopes are admin-approved.
4. **Deploy + install** — `cd static/shipcheck && npm run build` (regenerates
   `static/shipcheck/build`, the resource the manifest points to), then
   `forge deploy -e production`, then in the developer console: Distribution → Sharing → Jira, and copy the **installation link**
   (that link is what judges use; do NOT pick "Sharing within organization").
5. **Attach the ship-gate validator to the Done transition (REQUIRED —
   fix round 11, the 4 Dec 2026 live-test finding)** — declaring
   `jira:workflowValidator` in the manifest only REGISTERS the validator
   in Jira; a project admin must still ADD it to a workflow transition
   before Jira ever invokes it (Atlassian's own workflow-validator
   tutorial, "Add the app to your workflow"). Without this step the gate
   NEVER RUNS: no mode setting matters, no decision is logged, and the
   4 Dec 2026 live test proved it (block mode saved, SHIP-6 + Highest
   blocker SHIP-7, still sailed to Done with zero `ship-gate-decision`
   log lines). Steps for a company-managed project: Project settings >
   Workflows > open the workflow the project uses > Edit > select the
   transition to Done > Validators > add "ShipCheck ship gate" > Publish.
   Verify on the settings page (Project settings > ShipCheck): it shows
   "Validator last ran …" after the first transition, or "has never run
   on this project yet" while the validator is still unattached.
6. **Re-consent for the new scope (G1)** — the manifest now
   requests `storage:app` (KVS: score history + per-project settings). A
   site admin approves it once after install/upgrade (Atlassian
   Administration → Connected apps → ShipCheck → approve the new scope).
   Until then the app still works — scores, gates, what-if and the MCP
   tools run on defaults — but no history is recorded and project
   settings cannot be saved; the panel says so instead of failing. The same one-time re-consent covers `manage:jira-project` (fix round 26 — PUT project property needs it; the deploy pipeline approves it with `--confirm-scopes`, and until then the Reviewer mirror stays unwritten while MCP reads Reviewer as off).
7. **Pull requests are read live from the GitHub + Bitbucket APIs (G2 layers D/D2)** — PR review status comes from `api.github.com`
   (`src/github.js`) and `api.bitbucket.org` (`src/bitbucket.js`, public repos, no auth) using the remote link already on the issue: link the
   PR from the issue (Jira issue → ⋯ → Link → Web Link, paste the GitHub
   or Bitbucket PR URL). No GitHub for Jira install needed, no PAT needed for public
   repos (60/hour shared; a site admin can store a fine-grained
   read-only PAT on the Release Dashboard "GitHub PR read" card for
   5,000/hour). Jira dev-status cannot verify PRs for this app on any
   site: it returns 401 for Forge tokens (proven permanent — see
   docs/JUDGES.md §6). If the GitHub read fails, the linked PR is shown
   with its review state unverified and the score never deducts for a PR
   it cannot verify. On the demo site the GitHub org IS connected (4 Dec
   02:42 WIB) and PR #1 is linked from SHIP-1 — read live (MERGED →
   never deducted, score stays 49). See docs/JUDGES.md §6 for the exact
   live re-test with an open PR (expected: unapproved + failing checks →
   31; approved + passing → 49; unapproved only → 41).
7. **Lint for real** — `forge lint` in CLI 16 requires login; it could not be
   run here (see build log). Run it right after login and fix anything it flags
   before submitting.
8. **Demo data** — the demo site already has a live SHIP project
   (SHIP-1 "Payment provider sandbox migration", 41 Not ready, blocker
   SHIP-5, 1 linked decision page, 1 remote-link PR) — see docs/DEVPOST-FINAL.md Field 8 for the verified live
   output. Or run `npm run seed` (scripts/seed-demo.mjs; needs
   JIRA_SITE/JIRA_EMAIL/JIRA_API_TOKEN env vars) or follow `docs/DEMO-SEED.md`
   by hand to build the 2-epic demo project on a fresh site (SHIP-12
   ≈ 86 Ready, SHIP-27 ≈ 34 Not ready — bundled fixtures, labelled
   DEMO DATA).
9. **Video (<5 min, public YouTube)** — full script in `docs/VIDEO-SCRIPT.md`
   (outline below).
10. **Submit on Devpost** — category Apps for Software Teams, bonus Best
   app with Atlassian MCP, installation link + video + description.
   Full copy-paste text: docs/DEVPOST-FINAL.md.
   Deadline: **22 Dec 2026 12:00 PT = 23 Dec 03:00 WIB**.

## Video v9 outline (~3:09, for the <5 min demo)

- 0:00–0:14 — The problem: "Every release, the same meeting: is this epic actually ready?" Show a Jira epic with 12 children, no clear answer — with the demo mode disclosed out loud.
- 0:14–1:13 — **Live MCP clip, ~59 s, recorded terminal session** (pty capture 4 Dec 2026, 41.73 s of real calls, exit 0; frames are screen-buffer snapshots, not renders): MCP client calls the FIVE tools on live SHIP-1 — connect + get-readiness 49 Not ready + gate SHIP-5 + `identity: user`, list-blockers full contract (key, summary, status, priority, real SHIP-5 link), list-missing-context (3 items: due date, children, test evidence), simulate-what-if 49 → 64 (+15, gate cleared, REAL call), get-release-readiness roll-up Unreleased worstScore 49, Bitbucket live PR #20 MERGED / PR #1 DECLINED — closing with real browser screenshots: the live panel on SHIP-1 (gauge 49/100, NO-GO banner) → the what-if result (49 → 64, "Hard gate clears"). Values verbatim from the verified live output (4 Dec 2026). Raw session evidence in the v6 build report (`hidden_files/VIDEO-RECUT-V6-20261204.md`).
- 1:13–1:40 — **Live gate scenes** (real browser captures, 4 Dec 2026): SHIP-12 "is blocked by" SHIP-13, created from the EPIC side → Block mode refuses the move to Done ("Transition failed — ShipCheck: SHIP-13 still blocks this release"), settings shows "Validator last ran … decision block (mode block)" → note mode lets the transition through with NO dialog (no form, no prompt — the validator cannot ask for a reason mid-transition), settings shows "… decision note (mode note)".
- 1:40–1:55 — Open the ShipCheck panel on SHIP-12: score **86, Ready**, gauge + checklist (demo data).
- 1:55–2:19 — Switch to SHIP-27: score **34, Not ready** (demo data). Walk the findings top-down: 1 open blocker, 6 of 12 children open, overdue, no decision page, no test evidence. Show the red NO-GO gate banner: the Highest-priority blocker forces Not ready whatever the score.
- 2:19–2:28 — Project dashboard: all epics sorted by score, lowest first.
- 2:28–2:43 — MCP session: get-readiness answers from the same score.
- 2:43–3:13 — How it works: reads run as you (permission-filtered), settings changes need a project admin, the ship-gate validator can stop the move to Done (warn/note/block, always fails open); Teamwork Graph for people/workload context, Jira REST for issues/PRs/pages, score falls back to Jira-only without TWG. The same five checks are also exposed over MCP.
- 3:13–3:29 — End card: install link + "Apps for Software Teams, Best app with Atlassian MCP".
  (v6 was cut at the live baseline 49, what-if 49 → 64, 4 Dec 2026; file + sha256 in docs/DEVPOST-FINAL.md Field 10. v6 is Public at https://youtu.be/td1A1yY7U_E. v5 stays Public at https://youtu.be/LVPi6N74Zko. v9 is the previous video — same live MCP clip + gate scenes with new narration, Public at https://youtu.be/Far7POpOAdc, 3:09. v11-rev3 is the submitted video — 2:18, Public at https://www.youtube.com/watch?v=7Y-Zv_ObdJQ. v11-rev5 is a later alternate cut — 2:57, Public at https://www.youtube.com/watch?v=6pYjRI-6gKA. v11-rev4 FINAL stays Public at https://www.youtube.com/watch?v=VTYVlZDCbPw (2:23). v11-rev2 stays Public at https://www.youtube.com/watch?v=2_v-a10rt14 (1:43). v10 stays Public at https://youtu.be/f0OnC0LuEn8.)

## Live MCP response examples (verified 4 Dec 2026 — post-deploy run, source "twg+jira", identity "user")

Real output from the MCP client against the demo site
(`aldyfitry67.atlassian.net`, epic SHIP-1). Full output in
`docs/evidence/mcp-live-output-SHIP-1-round11.json` (plus the what-if
run `docs/evidence/mcp-whatif-SHIP-5-round11.json`; the v6 video clip's
terminal session was recorded 4 Dec 2026, 41.73 s, exit 0 — raw session
evidence in the v6 build report, hidden_files/VIDEO-RECUT-V6-20261204.md);
the same JSON is in `docs/DEVPOST-FINAL.md` Field 8.

```json
// get-readiness {"issueKey": "SHIP-1"} — abridged (notes verbatim)
{
  "issueKey": "SHIP-1",
  "summary": "Payment provider sandbox migration",
  "status": "Backlog",
  "score": 49,
  "band": "Not ready",
  "gates": [
    { "id": "critical-blocker", "title": "1 critical blocker open",
      "detail": "SHIP-5: Payment provider sandbox down",
      "url": "https://aldyfitry67.atlassian.net/browse/SHIP-5" }
  ],
  "source": "twg+jira",
  "identity": "user",
  "topFindings": [
    "blocker: 1 open blocker",
    "blocker: Due date passed (2026-11-20)",
    "high: 2 of 3 child issues still open",
    "medium: No test evidence linked"
  ],
  "counts": { "children": 3, "openChildren": 2, "openBlockers": 1,
              "openPullRequests": 0, "prsFromRemoteLinks": 0,
              "prsUnknown": false, "linkedPages": 1 },
  "notes": [
    "1 PR(s) read live from the GitHub API."
  ]
}
```

```json
// list-blockers {"issueKey": "SHIP-1"} — full contract, verbatim
{
  "issueKey": "SHIP-1", "score": 49, "band": "Not ready",
  "openBlockerCount": 1,
  "blockers": [
    { "key": "SHIP-5", "summary": "Payment provider sandbox down",
      "status": "Backlog", "priority": "Highest",
      "url": "https://aldyfitry67.atlassian.net/browse/SHIP-5" }
  ],
  "identity": "user"
}
```

```json
// simulate-what-if {"issueKey": "SHIP-1", "resolveBlockers": "SHIP-5"}
{
  "issueKey": "SHIP-1", "source": "twg+jira",
  "before": { "score": 49, "band": "Not ready",
              "gates": [{ "id": "critical-blocker",
                          "title": "1 critical blocker open",
                          "detail": "SHIP-5: Payment provider sandbox down" }] },
  "after": { "score": 64, "band": "At risk", "gates": [] },
  "delta": 15,
  "applied": ["Resolve blocker SHIP-5"]
}
```

The 49 run above is the **current live state** (4 Dec 2026, post-deploy
run — decision page linked, PR #1 MERGED and read live from the GitHub
API).
The pre-link run (score 39, linkedPages 0, prsUnknown true, 5 findings)
is kept verbatim in `docs/evidence/` for history.

Note the `counts.openPullRequests: 0` above: PR #1 is MERGED, and a
merged PR is never deducted — the zero means "no open PRs", not "no PRs".
The panel reports PRs as "unavailable" instead of 0
when the read fails (`counts.prsUnknown`).

## Verified evidence (for the judge — everything below is a link, not a claim)

- **Deployed build:** deploy package HEAD 23c51b1, deploy run 48575706956 (GitHub Actions, 10 Dec 2026, `forge lint` clean, deployed v9.3.0) — https://github.com/HasanAsgap/shipcheck/actions/runs/48575706956. Unit tests green in CI: PR #113 run 47711535548 green. Deploy workflow now builds from the checkout directly — the deploy zip is deleted, no tarball snapshot. MCP live verified post-deploy in round 23 (SHIP-1 49, SBOX-1 89, SBOX-12 37, SBOX-35 65, identity "user", source "twg+jira"; get-readiness now carries reviewer + gateMode with source — MCP reads reviewer.enabled=false/source "defaults" for SBOX though the panel shows ON, proving the KVS partition; the property mirror lands on the next toggle save). Round 24 post-deploy: same four baselines (SHIP-1 49, SBOX-1 89, SBOX-12 37, SBOX-35 65); the re-save under the prior release warned the mirror PUT failed asUser ("Authentication Required") — fixed in the following release by an asApp fallback on throw; the happy path still waited on the re-save under that release. Evidence round 24: docs/evidence/mcp-live-output-SHIP-1-round24.json + docs/evidence/mcp-live-output-SBOX-1-round24.json + docs/evidence/mcp-live-output-SBOX-12-round24.json + docs/evidence/mcp-live-output-SBOX-35-round24.json. Round 25 post-deploy: same four baselines; the re-save under the prior release warned the mirror PUT failed (401) — fixed in the following release by a jiraPut fallback on asUser HTTP 401 + a browser-session mirror + identity-named failures; the happy path still waits on the re-save under that release. Evidence round 25: docs/evidence/mcp-live-output-SHIP-1-round25.json + docs/evidence/mcp-live-output-SBOX-1-round25.json + docs/evidence/mcp-live-output-SBOX-12-round25.json + docs/evidence/mcp-live-output-SBOX-35-round25.json. Round 26 post-deploy: same four baselines; the re-save under v7.8.0 landed the mirror with NO warning — reviewer:{enabled:true,source:"property"} for SBOX-1/SBOX-12/SBOX-35; root cause proven: Set project property needs `manage:jira-project` (scope added, 16 scopes) — the 401 was a scope gap, not an identity gap. Happy path PASSED: --request SBOX-35 → status "requested", reviewer Hasan Asgap, score 65 "At risk", commentId 10036, [verify] PASSED; the ADF comment is confirmed on SBOX-35, BUT the GovTimeline showed no approval-requested event and the panel said "No second-person approval recorded" — the request record + gov event live in MCP's KVS partition (fix round 27: mirror to the issue property `shipcheck-approval-request` + synthesize the timeline event). Evidence round 26: docs/evidence/mcp-live-output-SHIP-1-round26.json + docs/evidence/mcp-live-output-SBOX-1-round26.json + docs/evidence/mcp-live-output-SBOX-12-round26.json + docs/evidence/mcp-live-output-SBOX-35-round26.json + docs/evidence/mcp-request-live-round26.json (the --request response: status "requested", commentId 10036). Round 27 post-deploy: same baselines (SHIP-1 49, SBOX-1 89, SBOX-12 37; SBOX-35/36 deleted); the happy-path --request SBOX-37 PASSED (status "requested", reviewer Hasan Asgap, score 65 "At risk", commentId 10037, mirror {ok:true, via:"user"}); the GovTimeline NOW shows "Approval requested — 5/12/2026, 06.51.12 — Requested from Hasan Asgap at score 65" and the panel shows "Approval requested from Hasan Asgap … awaiting their approval" (browser-verified) — the round-27 fix (mirror the request to the issue property `shipcheck-approval-request` + synthesize the timeline event) closes the round-26 gap; the request still never approves anything by itself. Evidence round 27: docs/evidence/mcp-live-output-SHIP-1-round27.json + docs/evidence/mcp-live-output-SBOX-1-round27.json + docs/evidence/mcp-live-output-SBOX-12-round27.json + docs/evidence/mcp-whatif-SHIP-5-round27.json + docs/evidence/mcp-request-live-round27.json (the --request response: status "requested", commentId 10037, mirror ok:true via "user"). Previous deployed: the round-12 release (see docs/JUDGES.md for the version history). Round 28 post-deploy: MCP live verified (SHIP-1 49, what-if 49 → 64, SBOX-1 89, SBOX-12 37, guard refuses --request on SHIP-1; evidence docs/evidence/mcp-live-output-*-round28.json + mcp-whatif-SHIP-5-round28.json). Round 29 post-deploy: MCP round 33 PASSED under the then-current release (7/7 tools live; cut executed on SBOX-1 89 → 95 + restore → 89; evidence docs/evidence/mcp-cut-live-round33.json; verifier mcp-client/mcp-verify-round33.mjs). Round 34 post-deploy: MCP round 34 PASSED under v8.4.0 (7/7 tools live; SHIP-1 49, what-if 49 → 64, SBOX-1 89, SBOX-12 37, guard refuses --request on SHIP-1, cut preview dry-run 89 → 95; evidence docs/evidence/mcp-*-round34.json; verifier mcp-client/mcp-verify-round34.mjs). Round 35 post-deploy: MCP round 35 PASSED under v8.5.0 (8/8 tools live, incl. create-refinement-subtask dry-run; SHIP-1 49, what-if 49 → 64, SBOX-1 89, SBOX-12 37, guard refuses --request on SHIP-1, cut preview dry-run 89 → 95, subtask preview dry-run; coverage live 5 rows + peopleStatus live on SBOX-1 — Hasan Asgap, team ShipCheck Demo, open SBOX-9/10/11; evidence docs/evidence/mcp-*-round35.json; verifier mcp-client/mcp-verify-round35.mjs). Sweep round 13 (8 Dec 2026, PR #117 MERGED + DEPLOYED the round-13 release, 10 Dec 2026): ShipGate parity — blast radius grouped by component (display-only, from the scorer's own colliding incidents) in the panel + MCP get-readiness, and one-click Confluence Go/No-Go report publish (new scope `write:page:confluence`, 17 scopes; upgrade applied via `--confirm-scopes` at deploy; panel button + `publishGoNoGoReport` resolver; report lands in the space of the first linked Confluence page; live Publish test still needs a browser check). Round 36 post-deploy: MCP round 36 PASSED under the round-13 release (8/8 tools live; SHIP-1 49, what-if 49 → 64, SBOX-1 81, SBOX-12 37; blastRadius live in get-readiness, 1 row; guard refuses --request on SHIP-1; cut preview dry-run 81 → 95; subtask preview dry-run; evidence docs/evidence/mcp-*-round36.json; verifier mcp-client/mcp-verify-round36.mjs). Fix round 17 (10 Dec 2026): policy presets Strict/Standard/Hotfix + approval display names (no raw accountId UUID) + docs updated for v9.1.0 (HEAD c42334c, run 48380292447). Round 37 post-deploy: MCP round 37 PASSED under v9.1.0 (8/8 tools live; SHIP-1 49, what-if 49 → 64, SBOX-1 81, SBOX-12 37; cut preview dry-run 81 → 95; evidence docs/evidence/mcp-*-round37.json; verifier mcp-client/mcp-verify-round37.mjs). Publish-resolver fix (10 Dec 2026): Confluence URL parsing for display/tiny/viewpage links + v2 title lookup resolves the publish space (no new scope) + per-page diagnosis in the publish error + diagnostics spaceIdKnown/linkKind; deployed as v9.2.0 (HEAD d54e67f, run 48384527747). Round 38 post-deploy: MCP round 38 PASSED under v9.2.0 (8/8 tools live; SHIP-1 49, what-if 49 → 64, SBOX-1 81, SBOX-12 37; cut preview dry-run 81 → 95; evidence docs/evidence/mcp-*-round38.json; verifier mcp-client/mcp-verify-round38.mjs) — and the live proof for the publish fix: all 3 pages linked to SHIP-1 now read spaceIdKnown true (linkKind viewpage, fetchStatus ok), so the resolver finds a publish space where 6 browser clicks failed before; the browser Publish click itself is still pending as the final confirmation. Publish HTTP 0 fix (10 Dec 2026): the live Publish click (02:29 WIB) failed with "Confluence refused the page (HTTP 0)" — root cause was the POST itself: defaultConfluencePost used route`${path}` with the whole path as one interpolation, which throws "Disallowing path manipulation attempt" before any network call (the GET path already knew this, 3 Dec 2026); fixed with assumeTrustedRoute + namespace @forge/api import + the underlying error now surfaces on status 0; 452 tests, deployed as v9.2.1 (HEAD c56b9a2, run 48387466550). Report-link fix (10 Dec 2026): the Confluence v2 API returns `_links.webui` without the `/wiki/` prefix, so the panel's "Open the report" link opened a Jira dead-link page instead of the live report — fixed at the source by normalizing webui in `createReportPage` (already `/wiki/` stays, absolute gains `/wiki`, relative gains `/wiki/`, empty/non-string becomes null; no resolver or panel change); 454/454 tests, deployed as v9.2.2 (HEAD 7c950de, run 48489527358). Fix round 19 (10 Dec 2026): configurable scoring weights — all 14 deduction weights tunable per project (was 6) + SEV-1 hard gate (config `sevHardGate`, default off, Strict preset → sev1; gate forces band Not ready, score unchanged) + approval display-name fixes (caller lookup + 'the reviewer' fallback + mention text; no raw accountId); 470 tests, deployed as v9.3.0 (HEAD 23c51b1, run 48575706956). Round 39 post-deploy: MCP round 39 PASSED under v9.3.0 (8/8 tools live; SHIP-1 49, what-if 49 → 64, SBOX-1 74, SBOX-12 37; no sev gate by default; no-arg --request correctly refuses 'No one to ask' on the single-user site; explicit --request SBOX-1 returns already-pending, reviewer Test User 1, commentId 10075; cut preview dry-run 74 → 80; subtask preview dry-run; evidence docs/evidence/mcp-*-round39.json; verifier mcp-client/mcp-verify-round39.mjs). SBOX-1 moved 81 → 74 by the calendar (due date 2026-12-10 passed: due-soon −8 dropped, due-overdue −15 fired), not the code. Publish-title fix (10 Dec 2026): Confluence report title now carries a UTC HH:MM stamp (duplicate-title HTTP 400 fixed at the source); 472 tests, deployed as v9.3.1 (HEAD 1700112, run 48591970257).
- **Unit tests:** 485/485 pass — `src/scoring.test.js` (61, incl. the SHIP-1 baseline 49 / what-if 49 → 64 test cases (4–5 Dec 2026 live runs) / PR deductions incl. GitHub-API, + 9 new: SEV incidents + runbook, + 6 new: runbook SLA 1h/1d + legacy fallback + invalid SLA + unknown-age note, + 9 new in round 12: incident cluster + runbook rollback-section, + 7 new in round 19: SEV-1 hard gate off/sev1/sev1-sev2 + band force + what-if passthrough), `src/github.test.js` (6), `src/bitbucket.test.js` (5), `src/trigger.test.js` (8, incl. 3 new: pending-audit flush before re-score), `src/urls.test.js` (7), `src/config.test.js` (28, + 6 new: policy presets Strict/Standard/Hotfix — validate clean, strict heavier than standard heavier than hotfix, standard equals defaults, unknown id null, save round-trip; + 6 new: runbook SLA default/override/clamp/non-numeric/persist + property-wrapper P0; + 5 new in round 19: sevHardGate default/off/Strict + tunable-weight ranges + validate/save round-trip), `src/graph.test.js` (4), `src/history.test.js` (7), `src/prs.test.js` (3), `src/actions.test.js` (28, incl. the 5 release-readiness cases added in round 12 + people passthrough, + 1 new: MCP diagnostics, + 2 new in round 22: criticalBlockerKeys + structured findings, + 1 new in round 23: reviewer + gateMode diagnostic fields, + 1 new in round 29: cutChildrenAction, + 6 new in round 12: incidents in list-blockers + peopleStatus + coverage map + subtask preview, + 3 new in round 19: resolveRequestDisplayNames reviewer/caller + 'the reviewer' fallback), `src/validator.test.js` (36, incl. anti-leak + note mode + `evaluateGateRead` cases + override reason + 8 new: verdict-first, pending record, timing, + 4 new in round 29: formatBlockError + decideShipGate summaries), `src/riskcache.test.js` (8), `src/gatemode.test.js` (20, incl. the 4 gate modes + last-run-marker cases + 5 new: override reason; +3 in round 20: formatGateLastRun pure formatter + gov-event appends), `src/govlog.test.js` (10, NEW in round 20 — append-only KVS event log: namespace per issue/project, normalize + cap 20, record/get round-trip, never throws; +4 new in round 27: synthesize approval-requested events), `src/twg.test.js` (9 — load path deleted; TWG supplies teams/comments/goals, display only, never scored; + 5 new in round 12: openReleaseWorkFromGraph + assigned-work attribution), `src/reviewer.test.js` (25, second-person approval, + 4 new: TWG reviewer suggestions; +2 in round 20: approval + reviewer-toggle gov-event appends; +5 new in round 23: property mirror — parseReviewerFlag, readReviewerEnabled sources, save mirror report; +1 new in round 24: mirror via:'app' passthrough; fallback name is now 'the reviewer', never the raw accountId (fix round 17)), `src/audit.test.js` (32, incl. 8 new: claim-by-delete + claim fencing + post-verification self-delete, + 1 new: pending-registry registration, + 2 new in round 21: dedupe-signature createdAt + identical-decision regression), `src/approvalRequest.test.js` (27, NEW in round 22 — write-back approval request: idempotent post, supersede, self-request flag, comment ADF with @-mention, resolve; +9 new in round 27: request mirror to the issue property + property-aware read/resolve + mirror never breaks the request; +2 new in fix round 17: display-name fallbacks + resolveApprovalRequestNames; +1 new in round 19: approval comment @-mention fallback), `src/versions.test.js` (8, +3 new in round 29: childInScope/scopeChildren), `src/cut.test.js` (13, NEW in round 29 — planCut/executeCut guards + restore), `src/coverage.test.js` (17, NEW in round 12 — per-source coverage map: read/empty/not-permitted/unsupported/unknown), `src/subtask.test.js` (16, NEW in round 12 — create-refinement-subtask preview/execute guards + team-managed rejection), `src/storage.test.js` (3, NEW in round 12 — KVS key isolation), `src/links.test.js` (4), `src/jira.test.js` (53, jqlCount exact paging + assigneeLoadFallback exact count, + 4 new: Confluence v2 page read — createdAt/`when`/403/no-version, + 7 new in fix round 17: parseConfluencePageLink (10 URL forms) + display-URL title lookup + tiny-link title lookup + spaceId survives refused metadata GET + pickPublishSpace diagnosis, + 5 new in round 24: jiraPut asUser-first + asApp fallback on throw + putReviewerProperty via; + 3 new in round 25: jiraPut fallback on asUser HTTP 401 + putReviewerProperty failure names identity; + 3 new in round 27: putApprovalRequestProperty identity + failure naming + bad key; + 2 new in round 11: fetchUserDisplayName display name via Jira user API + failed lookup returns null, + 14 new in round 12: incident cluster + rollback body read + coverage {pages, read} contract + subtask createIssue/createmeta), `src/sweeper.test.js` (9, NEW — five-minute sweeper + pending registry), `src/setup.test.js` (12, NEW in round 19 — Admin Setup Status checks; +3 in round 20: last-run formatter, never "[object Object]"; +1 in PR #116: manifest-derived MCP tool-count test), `src/props.test.js` (4, NEW in round 19 — project-property unwrap), `src/blastradius.test.js` (6, NEW in round 13 — blast radius grouped by component, display-only, from the scorer's own colliding incidents), `src/report.test.js` (15, NEW in round 13 — Confluence Go/No-Go report builder + v2 page create, XML-escaped; + 5 new in fix HTTP 0 (10 Dec 2026): route-tag regression + asUser post + asApp fallback + status-0 error + HTTP 0 cause surfacing; + 2 new in report-link fix (10 Dec 2026): normalizeConfluenceWebui unit + live SHIP-1 shape; + 2 new in publish-title fix (10 Dec 2026): UTC HH:MM title stamp + same-day titles differ + invalid-date fallback). CI runs them on every push/PR: `.github/workflows/test.yml`.
- **PolicyConfig (per-project weights + bands, KVS):** `src/config.js` (+ `src/config.test.js`, 7 tests); the settings UI is the "Project scoring settings" card on the Release Dashboard (`static/shipcheck/src/App.jsx`).
- **Panel frontend + dependency-graph SVG:** `static/shipcheck/src/App.jsx` (panel, gauge, WhatIfPanel, TrendPanel) + `src/graph.js` (`DependencyGraph`); see it live on SHIP-1 in the demo site — https://aldyfitry67.atlassian.net/browse/SHIP-1 (panel) and the Release Dashboard (`jira:projectPage`) on the SHIP project.
- **Teamwork Graph + Jira data layer:** `src/twg.js` (curated GraphQL, paging, retry) + `src/jira.js` (Jira/Confluence/dev-status reads; `collectReadiness` logs `readiness-computed`).
- **Drift trigger:** `src/trigger.js` (+ `src/trigger.test.js`); the manifest `trigger` module subscribes to `avi:jira:updated:issue` + `avi:jira:commented:issue` + `avi:jira:assigned:issue` + `avi:jira:created/deleted:issuelink` — verification steps in `docs/JUDGES.md`.
- **Live MCP evidence:** `docs/evidence/mcp-live-output-SHIP-1-round22.json` (6/6 tools, SHIP-1 49, identity "user", what-if 49 → 64, source "twg+jira", roll-up "Unreleased" worstScore 49, structured findings, run 5 Dec 2026, post-deploy round 22) + the real-assumption what-if run `docs/evidence/mcp-whatif-SHIP-5-round22.json` (resolve SHIP-5: 49 → 64, +15, gate cleared) + `docs/evidence/mcp-live-output-SBOX-1-round21.json` (SBOX-1 89 Ready) + `docs/evidence/mcp-live-output-SBOX-12-round21.json` (SBOX-12 37 Not ready) + the live stale-runbook proof `docs/evidence/mcp-runbook-proof-round19.json` (SBOX-33 95 → 87, −8, SLA 1 hour, round 19 — still the latest −8 proof) + the fail-open simulation `docs/evidence/fail-open-simulation-round12.json` (labelled SIMULATION, 6/6 cases pass). Older files are the 49 state and the 39 pre-link state, kept for history. See `docs/evidence/README.md` for the era note.
- **Judge instructions:** `docs/JUDGES.md` — install on a clean site, seed data, expected numbers, trigger + PR verification steps, and the §8 audit map (every file the judge should read).

## Known platform limits (read before judging the zeros)

- **Pull requests via Jira dev-status — not called anymore.** The
  backend used to read PRs from `/rest/dev-status/1.0/issue/detail`;
  that call returns HTTP 401 for every Forge token (proven permanent —
  see below), so the code no longer calls it at all. PRs are read live
  from the GitHub API instead (layer D) or parsed from the issue's
  remote links (layer C, review state unverified, never deducted).
  The 401 evidence is kept here so the removal is auditable, not
  silent: on this site the call returned 401 when made as the app
  (`asApp`); an earlier version tried the viewing user first (`asUser`, who
  holds the "View Development Tools" permission) and fell back to the
  app identity — verified live 3 Dec 13:48 UTC: in the MCP action
  context `asUser` threw "Authentication Required" and `asApp`
  still returned 401, so the read stayed blocked there. The panel runs
  the same code in a real user session — verified live 3 Dec 20:53 WIB, the
  panel also cannot read PRs and shows "PRs unavailable" (dev-status user
  threw: Authentication Required, app 401). Root cause, proven from
  the Forge product-REST reference: an operation must support OAuth 2.0
  and "Only /rest/api/3 paths are supported" —
  `/rest/dev-status/1.0/…` is not under `/rest/api/3`, so "Calling an
  unsupported operation with asUser() returns a 401" (same 401 "scope
  does not match" reported in the Atlassian Community, 2025-04-16).
  Connecting the org syncs PR data into Jira but cannot change how the
  endpoint authenticates Forge tokens. Control experiment (diagnose-pr
  run 47196265113, 4 Dec 03:28 WIB): the same endpoint with the
  site-owner API token answers 200 with 0 PRs and no errors — it works
  with user credentials and rejects only Forge tokens. (It returns 0
  PRs even with user credentials because PR #1's title/branch do not
  mention SHIP-1 — dev-status was never going to feed PR #1 anyway.)
  - **GitHub org connected 4 Dec 2026 — the 401 is permanent, not a sync
    delay.** The org (HasanAsgap) was connected 4 Dec 02:42 WIB
    ("HasanAsgap is now connected!", All repos) and the panel STILL
    cannot read PRs via dev-status (verified live 4 Dec 2026).
  - **GitHub API read (G2 layer D).** The backend now reads
    PR state straight from `api.github.com` (`src/github.js`) using the
    remote link already on the issue: open → OPEN, closed+merged →
    MERGED, closed unmerged → DECLINED; approved = latest deciding
    review; checksFailed = any completed check run with conclusion
    `failure`. A PR read live is a JUDGED PR (`source: 'github-api'`)
    and is deducted exactly like a dev-status PR (8 unapproved + 10
    failed checks = 18). Unreadable PRs stay remote-link UNKNOWN, never
    guessed. Unauthenticated reads are 60/hour on a shared Forge egress
    IP (observed dry 4 Dec 2026); a site admin can store a fine-grained
    read-only PAT on the Release Dashboard ("GitHub PR read" card,
    `getGithubPatStatus` / `saveGithubPat` / `clearGithubPat` resolvers)
    for 5,000/hour. The token is write-only — never returned to the
    client. External egress is declared in the manifest
    (`permissions.external.fetch.backend: https://api.github.com`,
    `inScopeEUD: false` — no Jira or user data leaves Atlassian).
  - **Remote-link fallback (G2 layer C).** When dev-status
    fails, the app parses the issue's remote links for PR URLs
    (GitHub/Bitbucket/GitLab) using the `read:jira-work` scope it already
    has. A parsed link proves the PR exists and is linked — its review
    state is UNKNOWN, so it is counted (`counts.prsFromRemoteLinks`) and
    shown in the panel ("linked from the issue, review state unverified") but NEVER
    deducted as "unapproved" (the engine excludes `source: 'remote-link'`
    from PR deductions). Add a remote link on SHIP-1 to a GitHub PR and
    the panel shows it; the score does not change until the review state
    is verified via the GitHub API (layer D above) — dev-status can never
    verify it for a Forge app.
- **Teamwork Graph over MCP.** Since the deploy that enabled Teamwork Graph over MCP, the
  MCP server token CAN read Teamwork Graph: MCP calls now return
  `source: "twg+jira"` when the graph queries succeed (verified live
  3 Dec 13:48 UTC). On SHIP-1 the queries succeed with genuinely empty
  results (no comments, no goals yet) — which is why the panel shows
  "Source: Teamwork Graph + Jira" for the same issue. Before that the
  same calls returned `source: "jira-only"` with "Authentication Required"
  notes; that behaviour is gone, but the fallback still exists — if a TWG
  read fails, the call falls back to Jira data alone and says so. Same
  score either way; the graph data does not change any finding on SHIP-1.
- **MCP is the agent surface.** The eight tools answer over Atlassian MCP;
  the panel and the MCP tools work in Jira-only mode.

## How it maps to the Codegeist judging rubric (5 × 20%)

| Criterion (20% each) | Where ShipCheck answers it |
|---|---|
| Technological Implementation | Pure, unit-tested scoring engine (`src/scoring.js`, 485 unit tests across the suite incl. KVS history + PR-read guardrail + per-project config + named policy presets (Strict/Standard/Hotfix) + Confluence publish-space resolution + dependency graph + remote-link PR parsing + GitHub-API + Bitbucket-API PR read + ship-gate validator + Reviewer mode + auto audit comment + verdict-first async audit + audit-comment dedupe + add-only risk cache + write-back approval request + executable what-if cut + live SHIP-1 baseline: 41 / what-if 41 → 56 / PR deductions + 14 tunable weights + SEV-1 hard gate) with hard gates + what-if simulation (MCP tool + interactive panel preview, both using the project's configured weights); Forge Custom UI + Atlassian MCP server (8 tools) + agent skill module + `jira:workflowValidator` ship gate (warn by default, note/block mode on request, fail-open); KVS score history shown as "Score history" in the panel (component `TrendPanel`, needs the `storage:app` scope — admin re-consent once after deploy); drift trigger `avi:jira:updated:issue` + `avi:jira:commented:issue` + `avi:jira:assigned:issue` + `avi:jira:created/deleted:issuelink` re-scores on every issue change, comment, assignment or link change; Teamwork Graph curated reads with a Jira-only fallback that never throws; PRs are read live from the GitHub API (optional read-only PAT on the dashboard, 5,000/hour) because dev-status rejects Forge tokens — unreadable PRs fall back to remote-link parsing (review state unverified, never deducted); reads run as the viewer (`asUser` first) and report `identity: "user"`, settings changes need a project admin, PAT changes need a site admin |
| Design | One question per surface: issue panel answers "ship or not" in seconds (gauge + NO-GO gate banner + checklist with a next action per finding); dependency-graph SVG (epic ↔ blockers ↔ children, clickable nodes); project dashboard ranks epics lowest-first + per-project scoring settings; every finding names its evidence and a next action; interactive what-if preview and score trend in the panel |
| Potential Impact | Every release go/no-go meeting runs on this question; the score replaces gut feel with auditable evidence, and the what-if shows exactly which fix moves the number |
| Innovation / Idea | Gates, not vibes — the score is evidence, the gate is the decision; the same deterministic engine powers the panel and the MCP server, so an external agent asks the same question and gets the same answer; per-project PolicyConfig (weights + bands in KVS, tuned on the dashboard) instead of hardcoded weights; a drift trigger keeps the trend alive without anyone opening the panel |
| Presentation | Demo video v11-rev3 (2:18, <5 min, the submitted cut; v11-rev5 2:57 is a later alternate) opening with the problem, then a live agent MCP session on real data (round 20, 14 tool calls, all 8 tools: SHIP-1 41, what-if 41 → 56, cut SBOX-1 74 → 80 + restore → 74) opening with the Jira hook (ring 41) cut to Tools (8) full-frame, then real browser stills (Strict preset ring 0/100 → restore 41/100, Publish to Confluence page 3833883, MEDIUM "1 unapproved PR" in full, Gate history in full, What-If 41 → 56, Reviewer "Reviewer Mode is off") + live gate scenes (Block refusal with the exact error + note mode with no dialog), fixture demos moved after the live proof, how-it-works naming asUser reads + admin gates + the ship-gate validator, live demo project on the demo site (SHIP-1 41) + seeded 2-epic demo fixtures (SHIP-12 86 Ready / SHIP-27 34 Not ready), `skill.md` + agent skill module so a third-party agent can try the tools in 2 minutes, and this README mapping; the submitted demo video v11-rev3 is Public on YouTube (https://www.youtube.com/watch?v=7Y-Zv_ObdJQ); v11-rev5 (later alternate cut) is Public at https://www.youtube.com/watch?v=6pYjRI-6gKA; v11-rev4 FINAL remains Public at https://www.youtube.com/watch?v=VTYVlZDCbPw; v11-rev2 remains Public at https://www.youtube.com/watch?v=2_v-a10rt14; v10 remains Public at https://youtu.be/f0OnC0LuEn8; v9 remains Public at https://youtu.be/Far7POpOAdc |

## Shipped (features, not roadmap)

These are in the app today — they used to sit in the roadmap below and
were moved here when they shipped:

1. **Score history & trends** — ✅ SHIPPED 3 Dec 2026: snapshots
   to Forge KVS on every readiness computation + the "Score history" surface in the live
   panel (component `TrendPanel`). ⚠️ (G1): the `storage:app` scope was MISSING from
   the manifest, so KVS silently failed in production — the panel showed
   "No history yet" after many live checks. The scope is now in the manifest;
   a site admin must re-consent once after deploy, then history starts
   accumulating (plus drift snapshots from the G7 trigger below).
2. **What-if in the panel** — ✅ SHIPPED 3 Dec 2026: WhatIfPanel
   with per-blocker/per-PR toggles, before → after + delta + "hard gate
   clears". The preview now uses the project's configured
   weights/bands, so it matches the server score.
3. **Agent skill module** — ✅ SHIPPED 3 Dec 2026: `MCP:skill`
   module in `manifest.yml` + `skills/shipcheck-readiness/SKILL.md` for
   coding agents (8 tools, gates, grounding rules).
4. **MCP tools** — ✅ SHIPPED 3 Dec 2026: the same seven
   tools exposed over Atlassian MCP (key `shipcheck-mcp`), verified live
   6/6 on SHIP-1 (round 22; 5/5 through round 21, 4/4 in the v5 era — live baseline 49, what-if 49 → 64; the pre-link run
   at score 39 is in `docs/evidence/` for history — see "Live MCP
   response examples" above). Reads run as the viewer (`asUser` first)
   and report `identity: "user"`; `list-blockers` returns the full
   contract (key, summary, status, priority, real deep link).
9. **Ship-gate validator (G6, acting gate)** — ✅ SHIPPED 4 Dec 2026:
   `jira:workflowValidator` module (`src/validator.js` +
   `src/riskcache.js`, 20 tests): per-project warn/note/block mode via the
   `shipcheck-ship-gate` project property (default warn); block mode
   refuses the Done transition while a Highest/Critical blocker is
   open. Enforces an add-only risk cache (a blocker leaves the cache
   only on positive evidence of Done; entries expire after 24 h) and
   fails open on any error, so a bad day never blocks a release.
   Verification steps (set the property, block-mode test) are in
   `docs/JUDGES.md` §9.
10. **Ship-gate settings page** — ✅ SHIPPED 4 Dec 2026:
    `jira:projectSettingsPage` module (Project settings > ShipCheck):
    off / warn / note / block radio + Save, no curl needed. Writes to Forge
    KVS (`src/gatemode.js` — no new scope, storage:app already held);
    saving needs a project admin (`ADMINISTER_PROJECTS`, checked
    server-side). Read order: settings page (KVS) first, then the Jira
    project property, then the default (warn); the page shows which
    source is in effect and prints the one-REST-call property mirror.
11. **Live discovery — validator cold-start close** — ✅ SHIPPED 4 Dec
    2026: the validator makes one live read of the issue's "is blocked
    by" links at transition time and enforces any open Highest/Critical
    blocker it finds there, even on an epic that was never opened and
    nothing was cached for (`src/validator.js`:
    `liveOpenCriticalBlockers`, pure + unit-tested). Discovered blockers
    are recorded in the risk cache and named in the error by KEY only —
    the live read runs as the app, so its summaries are never used
    (no-leak rule). A link whose priority is unreadable is not critical
    (fail-open for that key). Fail-open on any failure is unchanged.
12. **Release / Version Roll-up** — ✅ SHIPPED 4 Dec 2026: the dashboard
    groups epics by fixVersion (`src/versions.js`, pure; `src/jira.js`
    fetches `fixVersions` and returns `rollup` with the rows). A release
    is only as ready as its worst epic — group score is the minimum epic
    score, group band is the worst epic band (not the band of the worst
    score: an epic can be Not ready by gate while its score is high).
    Epics with no fixVersion land in "Unreleased"; unscored epics are
    skipped so they cannot drag a release to 0.
5. **Per-project scoring settings (G4)** — ✅ SHIPPED:
   PolicyConfig in KVS (`src/config.js`): 6 tunable weights + 2 band
   thresholds per project, edited on the Release Dashboard, validated +
   clamped server-side, applied by the panel, MCP and what-if alike.
   Needs the `storage:app` scope (G1) + admin re-consent; without it the
   app scores with defaults and says so.
6. **Dependency graph (G8)** — ✅ SHIPPED: SVG in the issue
   panel (`src/graph.js` + `DependencyGraph`): epic ↔ blockers (red) ↔
   children, from the same engine input as the score; node clicks navigate
   via `router.navigate` (live mode).
7. **Drift trigger (G7)** — ✅ SHIPPED (extended since): `trigger` module
   `avi:jira:updated:issue` + `avi:jira:commented:issue` +
   `avi:jira:assigned:issue` + `avi:jira:created/deleted:issuelink`
   re-scores a changed issue (or a commented / assigned / linked one)
   and records a KVS snapshot, so the trend grows without anyone opening
   the panel. Read-only; needs the `storage:app` scope (G1). Note: an
   early verification used a comment as the stimulus, but
   `updated:issue` fires on field changes ONLY (comments never fire it on
   Jira Cloud) — the comment event closes that gap. Live verification
   (3 Dec 20:45–21:03 UTC): due-date change fired `updated:issue`
   (SHIP-2 score 67), assignment fired `assigned:issue` (SHIP-2 score
   82), link create/delete fired `created/deleted:issuelink` for both
   ends (SHIP-2 + SHIP-3, score 82). Production verification steps
   (change a field, wait 3+ min, look for `drift-trigger-done` +
   `readiness-computed` in the Forge logs) are in `docs/JUDGES.md`.
8. **Remote-link PR fallback (G2 layer C)** — ✅ SHIPPED:
   when dev-status fails, PR URLs are parsed from the issue's remote
   links (`src/prs.js`); signals carry state UNKNOWN and are never
   deducted. The panel shows "linked from the issue, review state unverified".

## Roadmap (after the contest — the app keeps living)

1. **Release mode** — PARTIALLY SHIPPED 4 Dec 2026: the Release Roll-up
   groups epics by fixVersion with the worst score/band per release (see
   item 12 above). A single release-level score of its own (not just the
   worst epic's) is still open. (Per-project weight/threshold
   configuration SHIPPED — see item 5 above.)
2. **Write-back to Teamwork Graph** — publish each readiness assessment as
   a document linked to the epic (graph:connector), so the score is
   discoverable from the graph, not just read from it.
3. **Marketplace listing** — publish as a free app after the contest, with
   the MCP server as the headline agent feature.
4. **Acting gates (G6)** — the ship-gate workflowValidator SHIPPED
   (see item 9 above: warn/note/block mode, add-only risk cache, fail-open).
   Still deferred: agent actions `create-follow-up-subtasks` +
   `post-verdict-comment` (user-triggered, permission check first),
   then a "Generate rollback runbook stub" panel button that creates +
   auto-links a Confluence page. Needs `write:jira-work` +
   `write:page:confluence` scopes + admin re-approval + reinstall;
   never auto-write without an explicit user action.
5. **Demo seeder (G3)** — one-click "Seed demo" on a fresh site (demo epic
   + Highest blocker + mixed children, idempotent, skips what it cannot
   create and reports honestly). Planned; needs `write:jira-work`.
6. **Five honesty statuses (G5)** — VERIFIED / STALE / MISSING /
   NOT_VISIBLE / INCOMPLETE across panel + MCP, with a TWG echo
   probe and graph synthesis from Jira/Confluence links when TWG is empty.
   Planned; builds on the `prsUnknown` / remote-link UNKNOWN pattern.
7. **PR via Teamwork Graph (G2 layer B)** — read external PRs with the
   `read:graph:pull-request:external` scope once the exact curated
   GraphQL field is confirmed from Atlassian's current TWG reference
   (the docs URL cited in the gap-hunt report 404s — do not guess the
   field). Planned; also needs the GitHub TWG connector on the site.
8. **Confluence runbook verifier (G13)** — `confluence:contentAction`
   that scores any page as a runbook. Lowest priority; only after G1–G6.
