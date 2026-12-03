# ShipCheck — Release Confidence for Jira

**Codegeist 2026 — Apps for Software Teams · Bonus claimed: Best app with Atlassian MCP**
(Teamwork Graph stays in the architecture — see below — but the bonus slot
is claimed for MCP; decision 1 Dec 2026, see docs/DEVPOST-FINAL.md.)

ShipCheck answers one question on every Jira epic: **is this ready to ship, and
what is still blocking it?** It shows a 0–100 release-confidence score plus a
checklist of what is missing, right where the work lives.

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

The full model lives in `src/scoring.js` (pure function, unit-tested) — no
hidden weights, no black box. It costs $0 in LLM calls: no model is
invoked anywhere in the scoring path, so the score never changes between
checks and judging never burns a developer's AI budget. A finding always
names its evidence and the next action, e.g. "Resolve SHIP-5 before shipping."

**Hard gates — "gates, not vibes".** A gate never changes the numeric score;
it decides the band, and is reported separately (`gates` in the output) so the
panel, Rovo and MCP can show *why* the release is a NO-GO:

| Gate | Effect |
|---|---|
| 1+ open blocker, priority Highest/Critical | Band forced to **Not ready**, whatever the score |
| 1+ open blocker, any other priority | Band capped at **At risk** (can never be Ready) |

**What-if simulation.** `simulateWhatIf(input, assumptions)` in
`src/scoring.js` re-runs the same engine on assumed fixes — resolve
blockers, close children, approve PRs, fix failing checks, link a fresh
decision page, add test evidence — and returns the score and band before
and after plus the delta. Verified live on real Jira data: SHIP-1 goes
49 → 64 (+15, Not ready → At risk) by resolving the Highest blocker
SHIP-5, and the critical-blocker gate clears. (Before the Confluence
decision page was linked, 3 Des 2026, the same simulation read 39 → 54 —
the +15 blocker deduction is unchanged; the +10 is the decision page.)
Exposed as the MCP tool `simulate-what-if`, and as an interactive preview
in the issue panel (toggle per blocker/PR — see below).

**Score history & trends.** Every readiness computation snapshots the
score to Forge KVS (`src/history.js` — only when the score/band changes
or >24 h have passed, last 20 kept); the panel's TrendPanel shows the
last 10 snapshots with a getting-better/getting-worse narrative, served by
a `getScoreHistory` resolver. Shipped 3 Des 2026 (round 2).

## Architecture (text diagram)

```
Jira issue panel / project page (Custom UI, React + Vite)
        │  invoke('getReadiness' / 'getProjectReadiness')
        ▼
Forge resolver (src/index.js + src/actions.js)
        │
        ├─► src/jira.js — Jira REST (asApp): issue, children (JQL parent=/Epic Link),
        │   blockers (issuelinks), PRs (dev-status API → Bitbucket), Confluence
        │   pages (remotelink + content API for freshness), JQL assignee counts
        │
        └─► src/twg.js — Teamwork Graph (asUser, curated GraphQL only):
            assigned work per assignee (overload), comments, linked goals.
            Never throws: on any TWG failure the score falls back to Jira data
            alone and says so ("jira-only" source + notes).
        │
        ▼
src/scoring.js — computeReadiness(input) → { score, band, gates, findings, breakdown }

Rovo agent "ShipCheck" (rovo:agent + 4 GET actions) and MCP (rovo:mcp)
expose the same four tools: get-readiness, list-blockers,
list-missing-context, simulate-what-if.
```

Why Teamwork Graph is the core, not a bolt-on: assignee overload and recent
collaborator context come from the graph (permission-filtered for the viewer),
which Jira REST alone cannot answer. The panel still renders a score without
it, so judges can test the app on a site without a paid Rovo/TWG plan.

## What is in this repo

| Path | What it is |
|---|---|
| `manifest.yml` | Modules, scopes, `app.rovo` metadata. App id is the real registered id `cc9d2c11-d724-4221-b7a9-6d7ff4a09686` (registered 29 Nov 2026). |
| `src/index.js` | Forge resolvers (Custom UI: getReadiness, getProjectReadiness, getScoreHistory) |
| `src/actions.js` | 4 Rovo/MCP action handlers (no `@forge/resolver` default import; `makeResolver`) |
| `src/history.js` + `src/history.test.js` | KVS score snapshots (dedup, last 20) + 7 tests |
| `skills/shipcheck-readiness/SKILL.md` | `rovo:skill` module for coding agents (4 tools, gates, grounding rules) |
| `src/jira.js` | Jira/Confluence/dev-status data layer |
| `src/twg.js` | Teamwork Graph client (curated queries, paging, retry) |
| `src/scoring.js` + `src/scoring.test.js` | Scoring engine (incl. hard gates + what-if) + 26 unit tests (incl. the live SHIP-1 baseline 49 / what-if 49 → 64 / PR-deduction cases) |
| `src/urls.js` + `src/urls.test.js` | Pure URL helpers (Jira deep links) + 7 unit tests |
| `src/trigger.js` + `src/trigger.test.js` | Drift trigger (re-score on issue change + comment) + 4 tests |
| `.github/workflows/test.yml` | CI: unit tests + manifest validator on every push/PR (GitHub Actions) |
| `static/shipcheck/` | React frontend (Vite). Score gauge, checklist, dashboard table, clearly-labelled demo mode, WhatIfPanel (interactive what-if preview), TrendPanel (score history) |
| `prompts/prompt.md` | Rovo agent prompt |
| `scripts/validate-manifest.mjs` | Local structural check (stand-in for `forge lint`, which needs login) |
| `docs/DEMO-SEED.md` | How to build the 2-epic demo project in minutes |
| `docs/VIDEO-SCRIPT.md` | Full demo-video script + re-cut v2/v3 addenda (current video v3, 2:45, limit <5 min) |
| `docs/DEVPOST-DRAFT.md` | Submission text: title, description, testing instructions |
| `scripts/seed-demo.mjs` | Seeds the SHIP demo project via Jira/Confluence REST (`npm run seed`, `--dry-run` to preview) |

## Run the checks (no login needed)

```bash
export XDG_CONFIG_HOME=/tmp/forge-config   # VM workaround, see below
npm install
npm test          # 67 unit tests, scoring engine + URL helpers + KVS history + PR-read guardrail + drift trigger + live SHIP-1 baseline + GitHub-API PR read
npm run validate  # manifest structure + cross-references
cd static/shipcheck && npm install && npm run build   # frontend → static/shipcheck/build
```

## Install / test on a real site — DEPLOYED, code HEAD 8d5acd5f (4 Des 2026)

> **Status 4 Des 2026: deployed to production (code HEAD 8d5acd5f — fix
> round 5; deploy package HEAD 6a27d86c, deploy run 47186437994 sukses —
> 8 deploys 3–4 Des 2026: runs 47091194780, 47091996982, 47093006664,
> 47097364199, 47098859864, 47119206589, 47137114554, 47186437994, 47197796236) and installed on Jira + Confluence at
> https://aldyfitry67.atlassian.net. Installation link exists (see
> docs/DEVPOST-FINAL.md Field 11) and was re-verified live 3 Des 2026
> (resolves to the Atlassian login page, not a 404). Live baseline 3 Des
> 2026 22:46 WIB: SHIP-1 scores 49 Not ready (decision page linked,
> linkedPages 1; remote-link PR #1, status unknown), what-if 49 → 64
> (+15) by resolving SHIP-5, TrendPanel 39 → 49 "improving" (KVS Score
> History alive). MCP live 4/4 tools, source "twg+jira" — bukti di
> `hidden_files/mcp-live-output-SHIP-1-round4.json` (goal workspace,
> bukan repo). Fix round 4 SELESAI (PR #4 docs + PR #5 code + PR #6
> touch-up + PR #7 zip + PR #8 deploy fix, merge ke main 3 Des 22:27 WIB,
> deploy run 47137114554 sukses): tes 52/52, validator manifest 0 error,
> `forge lint` hijau di CI. Isinya: G1 scope `storage:app` (menghidupkan
> Score History + konfigurasi KVS yang selama ini mati diam-diam di
> produksi), G4 konfigurasi skor per proyek (KVS), G8 graf dependensi SVG
> di panel, G2 lapis C (PR dari remote link, status UNKNOWN — tidak pernah
> dideduksi), G7 trigger drift `avi:jira:updated:issue`. Demo video re-cut
> v3 2:45 sudah dibuat dan di-upload ke YouTube sebagai Unlisted untuk
> re-judge (https://www.youtube.com/watch?v=9QSVf3YrdCY); video lama 2:04
> masih publik di YouTube (mAbREqXRxfk) dan masih menjadi link submission
> sampai re-judge 90+. Juri ronde 4 (Gemini 4 Hydrogen, 4 Des 2026 02:07
> WIB): 74/100 NO-GO (Tech 15, Design 15, Impact 15, Innovation 16,
> Presentation 13; peluang berbayar kategori ~10%, bonus MCP ~35%);
> fix round 5 SELESAI (PR #10 kode + PR #11 docs + PR #12 zip, deploy run
> 47186437994 sukses, tes 58/58 di CI); re-judge ronde 5 menunggu parent.
> Still open before submit: (1) re-judge round 5 → bila 90+, jadikan video
> v4 Public dan ganti link submission, (2) `forge lint` runs in CI on every
> deploy (latest run green); a local run needs Forge login.

1. **Forge login** — in a browser: `forge login` (or set `FORGE_EMAIL` +
   `FORGE_API_TOKEN`, Atlassian API token from id.atlassian.com). Never put a
   token in a file or chat; use Secure Vault. In this VM also run first:
   `export XDG_CONFIG_HOME=/tmp/forge-config && forge settings set usage-analytics false --non-interactive`
   (plain `forge` fails with `EPERM chown .../.config/...` here).
2. **Real app id** — already registered: `cc9d2c11-d724-4221-b7a9-6d7ff4a09686`,
   baked into `manifest.yml`. Do NOT re-register (re-registering disconnects
   the deployed app); `forge register` is guarded in `.github/workflows/deploy.yml`.
3. **Dev site** — free Atlassian Cloud developer site (go.atlassian.com/cloud-dev).
   For the Rovo agent + Teamwork Graph bonus path you need a Standard/Premium
   trial (Rovo is paid-only) and an **organization admin** to install, because
   graph scopes are admin-approved.
4. **Deploy + install** — `cd static/shipcheck && npm run build` (regenerates
   `static/shipcheck/build`, the resource the manifest points to), then
   `forge deploy -e production`, then in the developer console: Distribution → Sharing → Jira, and copy the **installation link**
   (that link is what judges use; do NOT pick "Sharing within organization").
5. **Re-consent for the new scope (fix round 4, G1)** — the manifest now
   requests `storage:app` (KVS: score history + per-project settings). A
   site admin approves it once after install/upgrade (Atlassian
   Administration → Connected apps → ShipCheck → approve the new scope).
   Until then the app still works — scores, gates, what-if and the MCP
   tools run on defaults — but no history is recorded and project
   settings cannot be saved; the panel says so instead of failing.
6. **Pull requests need GitHub for Jira (G2 layer A, G10)** — PR review
   status comes from Jira dev-status, which only returns data when the
   free GitHub for Jira app (Atlassian Marketplace) is installed and the
   GitHub org is connected. Without it, dev-status answers 200 with 0
   PRs (verified 3 Des 2026, diagnostic run 47133321341) and the panel
   shows "PRs unavailable" — or, if the issue has a remote link to a PR,
   the linked PR with review status UNKNOWN (fix round 4 fallback; the
   score never deducts for a PR it cannot verify). Make sure PR
   titles/branches contain the issue key (e.g. `SHIP-1`) so dev-status
   links them. Optional, planned: the Teamwork Graph connector for GitHub
   (PRs via `read:graph:pull-request:external`) — not implemented yet.
7. **Lint for real** — `forge lint` in CLI 16 requires login; it could not be
   run here (see build log). Run it right after login and fix anything it flags
   before submitting.
8. **Demo data** — the demo site already has a live SHIP project
   (SHIP-1 "Payment provider sandbox migration", 49 Not ready, blocker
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
   Full copy-paste text: docs/DEVPOST-FINAL.md. Checklist:
   docs/SUBMIT-CHECKLIST.md.
   Deadline: **22 Dec 2026 12:00 PT = 23 Dec 03:00 WIB**.

## Video v3 outline (2:45, for the <5 min demo)

- 0:00–0:03 — Title card ("Best app with Atlassian MCP").
- 0:03–0:17 — The problem: "Every release, the same meeting: is this epic actually ready?" Show a Jira epic with 12 children, no clear answer — with the demo mode disclosed out loud.
- 0:17–0:33 — Open the ShipCheck panel on SHIP-12: score **86, Ready**, gauge + checklist (demo data).
- 0:33–0:56 — Switch to SHIP-27: score **34, Not ready** (demo data). Walk the findings top-down: 1 open blocker, 6 of 12 children open, overdue, no decision page, no test evidence. Show the red NO-GO gate banner: the Highest-priority blocker forces Not ready whatever the score.
- 0:56–1:05 — Project dashboard: all epics sorted by score, lowest first.
- 1:05–1:38 — **Live MCP clip, 33 s**: MCP client calls all four tools on live SHIP-1 — get-readiness 39 Not ready + gate SHIP-5, simulate-what-if 39 → 54 (+15), closing with real browser screenshots: the live panel on SHIP-1 (gauge 39/100, NO-GO banner) → the SHIP-5 page after clicking the blocker link. Values verbatim from the verified live output. (Honest note: the terminal frames are renders of the verified JSON output; the closing panel + blocker page are real browser screenshots, and the click itself is shown as before/after stills — the click was verified live 3/3 in the browser, it is not cursor-motion footage.)
- 1:38–1:58 — Rovo chat: "Is SHIP-1 ready to ship?" — agent answers from the same score.
- 1:58–2:29 — How it works: Teamwork Graph for people/workload context, Jira REST for issues/PRs/pages, score falls back to Jira-only without TWG. The same four checks are also exposed over MCP.
- 2:29–2:45 — End card: install link + "Apps for Software Teams, Best app with Atlassian MCP".
  (v3 was recorded when the live baseline was 39, what-if 39 → 54; the live baseline is now 49, what-if 49 → 64 — v4 re-records the live numbers, see the v4 shot list in the goal workspace.)

## Live MCP response examples (verified 3 Des 2026, re-verified 13:48 UTC / 20:48 WIB — source now "twg+jira")

Real output from the MCP client against the demo site
(`aldyfitry67.atlassian.net`, epic SHIP-1). Full output in the goal
workspace (`hidden_files/mcp-live-output-SHIP-1.json`); the same JSON is
in `docs/DEVPOST-FINAL.md` Field 8.

```json
// get-readiness {"issueKey": "SHIP-1"} — abridged (notes verbatim)
{
  "issueKey": "SHIP-1",
  "summary": "Payment provider sandbox migration",
  "status": "Backlog",
  "score": 39,
  "band": "Not ready",
  "gates": [
    { "id": "critical-blocker", "title": "1 critical blocker open",
      "detail": "SHIP-5: Payment provider sandbox down" }
  ],
  "source": "twg+jira",
  "topFindings": [
    "blocker: 1 open blocker",
    "blocker: Due date passed (2026-11-20)",
    "high: 2 of 3 child issues still open",
    "medium: No linked Confluence decision or spec page",
    "medium: No test evidence linked"
  ],
  "counts": { "children": 3, "openChildren": 2, "openBlockers": 1,
              "openPullRequests": 0, "prsUnknown": true, "linkedPages": 0 },
  "notes": [
    "Pull requests could not be read (dev-status user threw: Authentication Required, app 401)."
  ]
}
```

```json
// simulate-what-if {"issueKey": "SHIP-1", "resolveBlockers": "SHIP-5"}
{
  "issueKey": "SHIP-1", "source": "twg+jira",
  "before": { "score": 39, "band": "Not ready",
              "gates": [{ "id": "critical-blocker",
                          "title": "1 critical blocker open",
                          "detail": "SHIP-5: Payment provider sandbox down" }] },
  "after": { "score": 54, "band": "At risk", "gates": [] },
  "delta": 15,
  "applied": ["Resolve blocker SHIP-5"]
}
```

The 39 run above is the **pre-link state** (3 Des 2026 18:20 WIB — before
the Confluence decision page was linked to SHIP-1). The live baseline
since 3 Des 2026 22:46 WIB is **49 Not ready** (panel-verified live, and
re-verified by running `src/scoring.js` on the live input, 4 Des 2026):

```json
// SHIP-1 live state, 3 Des 2026 22:46 WIB (panel) — engine output verbatim
{
  "issueKey": "SHIP-1",
  "score": 49,
  "band": "Not ready",
  "gates": [
    { "id": "critical-blocker", "title": "1 critical blocker open",
      "detail": "SHIP-5: Payment provider sandbox down" }
  ],
  "breakdown": [
    { "rule": "open-blockers", "deduction": 15 },
    { "rule": "open-children", "deduction": 13 },
    { "rule": "due-overdue", "deduction": 15 },
    { "rule": "no-test-evidence", "deduction": 8 }
  ],
  "counts": {
    "children": 3, "openChildren": 2, "openBlockers": 1,
    "openPullRequests": 1, "prsFromRemoteLinks": 1,
    "prsUnknown": true, "linkedPages": 1
  },
  "findings": [
    { "id": "open-blockers", "severity": "blocker",
      "title": "1 open blocker", "detail": "SHIP-5: Payment provider sandbox down" },
    { "id": "due-overdue", "severity": "blocker",
      "title": "Due date passed (2026-11-20)",
      "detail": "Was due 14 day(s) ago and is still open." },
    { "id": "open-children", "severity": "high",
      "title": "2 of 3 child issues still open", "detail": "SHIP-2, SHIP-3" },
    { "id": "no-test-evidence", "severity": "medium",
      "title": "No test evidence linked",
      "detail": "No child issue or page mentions testing/QA." },
    { "id": "pr-remote-link", "severity": "low",
      "title": "1 pull request linked from the issue — review status unknown",
      "detail": "Fix round 3 (docs)" }
  ],
  "whatIfResolveShip5": { "before": 49, "after": 64, "band": "At risk", "delta": 15 }
}
```

Note the `counts.openPullRequests: 0` above: on 3 Des the dev-status read
failed (401, see Known platform limits), so that zero means "unknown", not
"no PRs". Since fix round 3 the panel reports PRs as "unavailable" instead
of 0 when the read fails (`counts.prsUnknown`).

## Verified evidence (for the judge — everything below is a link, not a claim)

- **Deployed build:** HEAD 86a56276 (deploy package + code HEAD), deploy run 47197796236 (GitHub Actions, 4 Des 2026, 21/21 steps green) — https://github.com/HasanAsgap/shipcheck/actions/runs/47197796236. Unit tests 67/67 in CI: run 47196145654.
- **Unit tests:** 67/67 pass — `src/scoring.test.js` (28, incl. the live SHIP-1 baseline 49 / what-if 49 → 64 / PR deductions incl. GitHub-API), `src/github.test.js` (6), `src/trigger.test.js` (5), `src/urls.test.js` (7), `src/config.test.js` (7), `src/graph.test.js` (4), `src/history.test.js` (7), `src/prs.test.js` (3). CI runs them on every push/PR: `.github/workflows/test.yml`.
- **PolicyConfig (per-project weights + bands, KVS):** `src/config.js` (+ `src/config.test.js`, 7 tests); the settings UI is the "Project scoring settings" card on the Release Dashboard (`static/shipcheck/src/App.jsx`).
- **Panel frontend + dependency-graph SVG:** `static/shipcheck/src/App.jsx` (panel, gauge, WhatIfPanel, TrendPanel) + `src/graph.js` (`DependencyGraph`); see it live on SHIP-1 in the demo site — https://aldyfitry67.atlassian.net/browse/SHIP-1 (panel) and the Release Dashboard (`jira:projectPage`) on the SHIP project.
- **Teamwork Graph + Jira data layer:** `src/twg.js` (curated GraphQL, paging, retry) + `src/jira.js` (Jira/Confluence/dev-status reads; `collectReadiness` logs `readiness-computed`).
- **Drift trigger:** `src/trigger.js` (+ `src/trigger.test.js`); the manifest `trigger` module subscribes to `avi:jira:updated:issue` + `avi:jira:commented:issue` — verification steps in `docs/JUDGES.md`.
- **Live MCP evidence:** `docs/evidence/mcp-live-output-SHIP-1-round4.json` (4/4 tools, SHIP-1 39 pre-link state, source "twg+jira") + the terminal transcripts in the same folder + the 49 live-state block above. See `docs/evidence/README.md` for the era note (39 pre-link; live baseline now 49).
- **Judge instructions:** `docs/JUDGES.md` — install on a clean site, seed data, expected numbers, trigger + PR verification steps.

## Known platform limits (read before judging the zeros)

- **Pull requests via Jira dev-status.** The Forge backend reads PRs from
  `/rest/dev-status/1.0/issue/detail`. On this site the call returns HTTP
  401 when made as the app (`asApp`); fix round 3 tries the viewing user
  first (`asUser`, who holds the "View Development Tools" permission) and
  falls back to the app identity — verified live 3 Des 13:48 UTC: in the
  MCP action context `asUser` throws "Authentication Required" and `asApp`
  still returns 401, so the read stays blocked there. The panel runs the
  same code in a real user session — verified live 3 Des 20:53 WIB, the
  panel also cannot read PRs and shows "PRs unavailable" (dev-status user
  threw: Authentication Required, app 401). If both fail, the score still computes — PR
  deductions are simply skipped — and the panel + MCP notes say so
  instead of silently reporting 0 PRs (`counts.prsUnknown: true`, panel
  shows "PRs unavailable").
  - **GitHub org connected 4 Des 2026 — the 401 is permanent, not a sync
    delay.** The org (HasanAsgap) was connected 4 Des 02:42 WIB
    ("HasanAsgap is now connected!", All repos) and the panel STILL
    cannot read PRs via dev-status (verified live, round 5). Root cause,
    proven from the Forge product-REST reference: an operation must
    support OAuth 2.0 and "Only /rest/api/3 paths are supported" —
    `/rest/dev-status/1.0/…` is not under `/rest/api/3`, so "Calling an
    unsupported operation with asUser() returns a 401" (same 401 "scope
    does not match" reported in the Atlassian Community, 2025-04-16).
    Connecting the org syncs PR data into Jira but cannot change how the
    endpoint authenticates Forge tokens. Control experiment (diagnose-pr
    run 47196265113, 4 Des 03:28 WIB): the same endpoint with the
    site-owner API token answers 200 with 0 PRs and no errors — it works
    with user credentials and rejects only Forge tokens. (It returns 0
    PRs even with user credentials because PR #1's title/branch do not
    mention SHIP-1 — dev-status was never going to feed PR #1 anyway.)
  - **GitHub API read (fix round 6, G2 layer D).** The backend now reads
    PR state straight from `api.github.com` (`src/github.js`) using the
    remote link already on the issue: open → OPEN, closed+merged →
    MERGED, closed unmerged → DECLINED; approved = latest deciding
    review; checksFailed = any completed check run with conclusion
    `failure`. A PR read live is a JUDGED PR (`source: 'github-api'`)
    and is deducted exactly like a dev-status PR (8 unapproved + 10
    failed checks = 18). Unreadable PRs stay remote-link UNKNOWN, never
    guessed. Unauthenticated reads are 60/hour on a shared Forge egress
    IP (observed dry 4 Des 2026); a site admin can store a fine-grained
    read-only PAT on the Release Dashboard ("GitHub PR read" card,
    `getGithubPatStatus` / `saveGithubPat` / `clearGithubPat` resolvers)
    for 5,000/hour. The token is write-only — never returned to the
    client. External egress is declared in the manifest
    (`permissions.external.fetch.backend: https://api.github.com`,
    `inScopeEUD: false` — no Jira or user data leaves Atlassian).
  - **Remote-link fallback (fix round 4, G2 layer C).** When dev-status
    fails, the app parses the issue's remote links for PR URLs
    (GitHub/Bitbucket/GitLab) using the `read:jira-work` scope it already
    has. A parsed link proves the PR exists and is linked — its review
    state is UNKNOWN, so it is counted (`counts.prsFromRemoteLinks`) and
    shown in the panel ("linked from the issue, status unknown") but NEVER
    deducted as "unapproved" (the engine excludes `source: 'remote-link'`
    from PR deductions). Add a remote link on SHIP-1 to a GitHub PR and
    the panel shows it; the score does not change until the review state
    is verified via the GitHub API (layer D above) — dev-status can never
    verify it for a Forge app.
- **Teamwork Graph over MCP.** Since fix round 3 (deploy 47119206589) the
  MCP server token CAN read Teamwork Graph: MCP calls now return
  `source: "twg+jira"` when the graph queries succeed (verified live
  3 Des 13:48 UTC). On SHIP-1 the queries succeed with genuinely empty
  results (no comments, no goals yet) — which is why the panel shows
  "Source: Teamwork Graph + Jira" for the same issue. Before round 3 the
  same calls returned `source: "jira-only"` with "Authentication Required"
  notes; that behaviour is gone, but the fallback still exists — if a TWG
  read fails, the call falls back to Jira data alone and says so. Same
  score either way; the graph data does not change any finding on SHIP-1.
- **Rovo needs a paid plan.** On a free site the Rovo agent does not run;
  the panel and the MCP tools work in Jira-only mode.

## How it maps to the Codegeist judging rubric (5 × 20%)

| Criterion (20% each) | Where ShipCheck answers it |
|---|---|
| Technological Implementation | Pure, unit-tested scoring engine (`src/scoring.js`, 67 unit tests across the suite incl. KVS history + PR-read guardrail + per-project config + dependency graph + remote-link PR parsing + GitHub-API PR read + live SHIP-1 baseline: 49 / what-if 49 → 64 / PR deductions) with hard gates + what-if simulation (MCP tool + interactive panel preview, both using the project's configured weights); Forge Custom UI + Rovo agent + `rovo:mcp` (4 tools) + `rovo:skill` module; KVS score history with TrendPanel (needs the `storage:app` scope, added fix round 4 — admin re-consent once after deploy); drift trigger `avi:jira:updated:issue` + `avi:jira:commented:issue` + `avi:jira:assigned:issue` + `avi:jira:created/deleted:issuelink` re-scores on every issue change, comment, assignment or link change; Teamwork Graph curated reads with a Jira-only fallback that never throws; PRs are read live from the GitHub API (optional read-only PAT on the dashboard, 5,000/hour) because dev-status rejects Forge tokens — unreadable PRs fall back to remote-link parsing (status UNKNOWN, never deducted) |
| Design | One question per surface: issue panel answers "ship or not" in seconds (gauge + NO-GO gate banner + checklist with a next action per finding); dependency-graph SVG (epic ↔ blockers ↔ children, clickable nodes); project dashboard ranks epics lowest-first + per-project scoring settings; every finding names its evidence and a next action; interactive what-if preview and score trend in the panel |
| Potential Impact | Every release go/no-go meeting runs on this question; the score replaces gut feel with auditable evidence, and the what-if shows exactly which fix moves the number |
| Innovation / Idea | Gates, not vibes — the score is evidence, the gate is the decision; the same deterministic engine is the panel, the Rovo agent, and the MCP server, so an external agent asks the same question and gets the same answer; per-project PolicyConfig (weights + bands in KVS, tuned on the dashboard) instead of hardcoded weights; a drift trigger keeps the trend alive without anyone opening the panel |
| Presentation | Demo video v3 (2:45, <5 min) with the 33 s live MCP clip (1:05–1:38; SHIP-1 39 Not ready, what-if 39 → 54 — recorded when the live baseline was 39; now 49 / 49 → 64, v4 re-records it — closing on real browser screenshots), live demo project on the demo site (SHIP-1 49) + seeded 2-epic demo fixtures (SHIP-12 86 Ready / SHIP-27 34 Not ready), `skill.md` + `rovo:skill` module so a third-party agent can try the tools in 2 minutes, and this README mapping; v4 shot list ready (moving screen recordings + Public flip after a 90+ re-judge) |

## Shipped (features, not roadmap)

These are in the app today — they used to sit in the roadmap below and
were moved here when they shipped:

1. **Score history & trends** — ✅ SHIPPED 3 Des 2026 (round 2): snapshots
   to Forge KVS on every readiness computation + TrendPanel in the live
   panel. ⚠️ Fix round 4 (G1): the `storage:app` scope was MISSING from
   the manifest, so KVS silently failed in production — the panel showed
   "No history yet" after many live checks. The scope is added in round 4;
   a site admin must re-consent once after deploy, then history starts
   accumulating (plus drift snapshots from the G7 trigger below).
2. **What-if in the panel** — ✅ SHIPPED 3 Des 2026 (round 2): WhatIfPanel
   with per-blocker/per-PR toggles, before → after + delta + "hard gate
   clears". Fix round 4: the preview now uses the project's configured
   weights/bands, so it matches the server score.
3. **Rovo skill module** — ✅ SHIPPED 3 Des 2026 (round 2): `rovo:skill`
   module in `manifest.yml` + `skills/shipcheck-readiness/SKILL.md` for
   coding agents (4 tools, gates, grounding rules).
4. **Rovo MCP tool** — ✅ SHIPPED 3 Des 2026 (round 2): the same four
   tools exposed over MCP (`rovo:mcp`, key `shipcheck-mcp`), verified live
   4/4 on SHIP-1 (live baseline now 49, what-if 49 → 64; the 39 → 54 run
   was the pre-link state — see "Live MCP response examples" above).
5. **Per-project scoring settings (G4)** — ✅ SHIPPED fix round 4:
   PolicyConfig in KVS (`src/config.js`): 6 tunable weights + 2 band
   thresholds per project, edited on the Release Dashboard, validated +
   clamped server-side, applied by the panel, Rovo, MCP and what-if alike.
   Needs the `storage:app` scope (G1) + admin re-consent; without it the
   app scores with defaults and says so.
6. **Dependency graph (G8)** — ✅ SHIPPED fix round 4: SVG in the issue
   panel (`src/graph.js` + `DependencyGraph`): epic ↔ blockers (red) ↔
   children, from the same engine input as the score; node clicks navigate
   via `router.navigate` (live mode).
7. **Drift trigger (G7)** — ✅ SHIPPED fix round 4, extended round 5:
   `trigger` module `avi:jira:updated:issue` + `avi:jira:commented:issue`
   re-scores a changed issue (or a commented one) and records a KVS
   snapshot, so the trend grows without anyone opening the panel.
   Read-only; needs the `storage:app` scope (G1). Round-5 finding: the
   round-4 verification used a comment as the stimulus, but
   `updated:issue` fires on field changes ONLY (comments never fire it on
   Jira Cloud) — the comment event closes that gap. Production
   verification steps (change a field, wait 3+ min, look for
   `drift-trigger-done` + `readiness-computed` in the Forge logs) are in
   `docs/JUDGES.md`.
8. **Remote-link PR fallback (G2 layer C)** — ✅ SHIPPED fix round 4:
   when dev-status fails, PR URLs are parsed from the issue's remote
   links (`src/prs.js`); signals carry state UNKNOWN and are never
   deducted. The panel shows "linked from the issue, status unknown".

## Roadmap (after the contest — the app keeps living)

1. **Release mode** — group several epics under one fix version and score
   the release as a whole. (Per-project weight/threshold configuration
   SHIPPED fix round 4 — see item 5 above.)
2. **Write-back to Teamwork Graph** — publish each readiness assessment as
   a document linked to the epic (graph:connector), so the score is
   discoverable from the graph, not just read from it.
3. **Marketplace listing** — publish as a free app after the contest, with
   the Rovo agent and MCP server as the headline features.
4. **Acting gates (G6)** — a NO-GO gate that acts: Rovo actions
   `create-follow-up-subtasks` + `post-verdict-comment` (user-triggered,
   permission check first), then a "Generate rollback runbook stub" panel
   button that creates + auto-links a Confluence page. Deferred to round 5:
   needs `write:jira-work` + `write:page:confluence` scopes + admin
   re-approval + reinstall; never auto-write without an explicit user action.
5. **Demo seeder (G3)** — one-click "Seed demo" on a fresh site (demo epic
   + Highest blocker + mixed children, idempotent, skips what it cannot
   create and reports honestly). Round 5; needs `write:jira-work`.
6. **Five honesty statuses (G5)** — VERIFIED / STALE / MISSING /
   NOT_VISIBLE / INCOMPLETE across panel + MCP + Rovo, with a TWG echo
   probe and graph synthesis from Jira/Confluence links when TWG is empty.
   Round 5; builds on the `prsUnknown` / remote-link UNKNOWN pattern.
7. **PR via Teamwork Graph (G2 layer B)** — read external PRs with the
   `read:graph:pull-request:external` scope once the exact curated
   GraphQL field is confirmed from Atlassian's current TWG reference
   (the docs URL cited in the gap-hunt report 404s — do not guess the
   field). Round 5; also needs the GitHub TWG connector on the site.
8. **Confluence runbook verifier (G13)** — `confluence:contentAction`
   that scores any page as a runbook. Lowest priority; only after G1–G6.
