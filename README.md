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
decision page was linked, 3 Des 2026, the same simulation read the
pre-link baseline — the +15 blocker deduction is unchanged; the +10 is
the decision page.)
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
        │   blockers (issuelinks), PRs (GitHub API via the issue's remote
        │   link — dev-status 401 is permanent, see Known limits),
        │   Confluence pages (remotelink + content API for freshness),
        │   JQL assignee counts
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
| `docs/VIDEO-SCRIPT.md` | Full demo-video script + re-cut v2/v3 addenda; current video v4 (~3:15, limit <5 min) — outline in README.md "Video v4 outline" |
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

## Install / test on a real site — DEPLOYED, deploy package HEAD 476e9f0e (4 Des 2026)

> **Status 4 Des 2026: deployed to production (deploy package HEAD 476e9f0e,
> deploy run 47209292069 sukses — 10 deploys 3–4 Des 2026: runs 47091194780,
> 47091996982, 47093006664, 47097364199, 47098859864, 47119206589,
> 47137114554, 47186437994, 47197796236, 47209292069) and
> installed on Jira + Confluence at
> https://aldyfitry67.atlassian.net. Installation link exists (see
> docs/DEVPOST-FINAL.md Field 11) and was re-verified live 3 Des 2026
> (resolves to the Atlassian login page, not a 404). Live baseline 3 Des
> 2026 22:46 WIB: SHIP-1 scores 49 Not ready (decision page linked,
> linkedPages 1; PR #1 MERGED, read live from the GitHub API, never
> deducted), what-if 49 → 64 (+15) by resolving SHIP-5, TrendPanel
> 39 → 49 "improving" (KVS Score History alive). MCP live 4/4 tools,
> source "twg+jira" — fresh era-49 run 4 Des 04:16 WIB in
> `docs/evidence/mcp-live-output-SHIP-1-round7.json`. Fix round 6 SELESAI
> (PR #14 code + PR #15 docs + PR #16 zip + PR #17 deploy-sync, merge ke
> main 4 Des 2026, deploy run 47197796236 sukses): tes 67/67, validator
> manifest 0 error, `forge lint` hijau di CI. Isinya: G2 lapis D (PR
> dibaca live dari api.github.com — akar 401 TERBUKTI permanen),
> trigger drift + `assigned:issue` + `created/deleted:issuelink`
> (terverifikasi live 3 Des 20:45–21:03 UTC), transkrip MCP live di-commit
> ke repo `docs/evidence/`, Known limits satu versi + angka konsisten.
> Fix round 7 SELESAI (PR #18 docs + PR #19 zip + PR #20 grep-cleanup,
> merge ke main 4 Des 2026, deploy run 47209292069 sukses): sinkronisasi
> dokumen ke baseline live 49 / what-if 49 → 64, bukti MCP era-49,
> video v4 ~3:15 (head-to-head 30 detik + klip MCP era-49).
> Demo video re-cut v4 ~3:15 sudah dibuat (era-49 + head-to-head 30 detik;
> file lokal, lihat Field 10 di docs/DEVPOST-FINAL.md); video v3 2:45
> masih Unlisted di YouTube (https://www.youtube.com/watch?v=9QSVf3YrdCY)
> dan video lama 2:04 masih publik di YouTube (mAbREqXRxfk) dan masih
> menjadi link submission sampai re-judge ronde 7. Juri ronde 6 (Gemini 4
> Hydrogen, 4 Des 2026 04:12 WIB): 77/100 NO-GO (Tech 17, Design 16,
> Impact 16, Inovasi 16, Presentasi 12; bonus MCP ~40%, peluang tempat
> berbayar ~15%); fix round 7 BERJALAN (sinkronisasi dokumen + bukti MCP
> era-49 + video v4); re-judge ronde 7 menunggu parent.
> Still open before submit: (1) re-judge ronde 7 → keputusan submit dari
> peluang juara vs 3 besar (target 99–100%, AL 4 Des 04:20 WIB) — verdict
> juri hanya alat ukur; bila submit, jadikan video v4 Public dan ganti
> link submission, (2) `forge lint` runs in CI on every deploy (latest
> run green); a local run needs Forge login.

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
6. **Pull requests are read live from the GitHub API (G2 layer D, fix
   round 6)** — PR review status comes from `api.github.com`
   (`src/github.js`) using the remote link already on the issue: link the
   PR from the issue (Jira issue → ⋯ → Link → Web Link, paste the GitHub
   PR URL). No GitHub for Jira install needed, no PAT needed for public
   repos (60/hour shared; a site admin can store a fine-grained
   read-only PAT on the Release Dashboard "GitHub PR read" card for
   5,000/hour). Jira dev-status cannot verify PRs for this app on any
   site: it returns 401 for Forge tokens (proven permanent — see
   docs/JUDGES.md §6). If the GitHub read fails, the linked PR is shown
   with its review state unverified and the score never deducts for a PR
   it cannot verify. On the demo site the GitHub org IS connected (4 Des
   02:42 WIB) and PR #1 is linked from SHIP-1 — read live (MERGED →
   never deducted, score stays 49). See docs/JUDGES.md §6 for the exact
   live re-test with an open PR (expected: unapproved + failing checks →
   31; approved + passing → 49; unapproved only → 41).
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

## Video v4 outline (~3:15, for the <5 min demo)

- 0:00–0:17 — Head-to-head, part 1: ShipCheck LIVE (SHIP-1 49 Not ready,
  hard gate SHIP-5, what-if 49 → 64, PR #1 MERGED read live, all 5 drift
  triggers verified) vs Ship Check (dmholr) FROZEN — score 88 but HOLD,
  because its score is an unweighted mean (7 pass + 1 fail = 88, still
  HOLD); read-only, no gate, no trigger, no what-if; frozen 34 days.
- 0:17–0:33 — Head-to-head, part 2: Spec-to-Code STALE (production v3.1
  "awaiting updated bundle deployment & re-verification", tests 72 vs
  102, frozen 19 days) vs Gatekeeper CONTRADICTORY (README "not one
  request has ever executed" vs LIMITS.md "5 live effects", tests 150 vs
  152 vs 169, frozen 15 days).
- 0:33–0:47 — The problem: "Every release, the same meeting: is this epic actually ready?" Show a Jira epic with 12 children, no clear answer — with the demo mode disclosed out loud.
- 0:47–1:02 — Open the ShipCheck panel on SHIP-12: score **86, Ready**, gauge + checklist (demo data).
- 1:02–1:26 — Switch to SHIP-27: score **34, Not ready** (demo data). Walk the findings top-down: 1 open blocker, 6 of 12 children open, overdue, no decision page, no test evidence. Show the red NO-GO gate banner: the Highest-priority blocker forces Not ready whatever the score.
- 1:26–1:35 — Project dashboard: all epics sorted by score, lowest first.
- 1:35–2:08 — **Live MCP clip, 33 s**: MCP client calls all four tools on live SHIP-1 — get-readiness 49 Not ready + gate SHIP-5, simulate-what-if 49 → 64 (+15), closing with real browser screenshots: the live panel on SHIP-1 (gauge 49/100, NO-GO banner) → the what-if result (49 → 64, "Hard gate clears"). Values verbatim from the verified live output (4 Des 2026 04:16 WIB). (Honest note: the terminal frames are renders of the verified JSON output; the closing panel + what-if frames are real browser screenshots.)
- 2:08–2:28 — Rovo chat: "Is SHIP-1 ready to ship?" — agent answers from the same score.
- 2:28–2:59 — How it works: Teamwork Graph for people/workload context, Jira REST for issues/PRs/pages, score falls back to Jira-only without TWG. The same four checks are also exposed over MCP.
- 2:59–3:15 — End card: install link + "Apps for Software Teams, Best app with Atlassian MCP".
  (v4 was recorded at the live baseline 49, what-if 49 → 64, 4 Des 2026; file + sha256 in docs/DEVPOST-FINAL.md Field 10.)

## Live MCP response examples (verified 4 Des 2026 04:16 WIB — era-49, source "twg+jira")

Real output from the MCP client against the demo site
(`aldyfitry67.atlassian.net`, epic SHIP-1). Full output in
`docs/evidence/mcp-live-output-SHIP-1-round7.json`; the same JSON is
in `docs/DEVPOST-FINAL.md` Field 8.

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
      "detail": "SHIP-5: Payment provider sandbox down" }
  ],
  "source": "twg+jira",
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
    "Jira dev-status does not accept Forge tokens (dev-status user threw: Authentication Required, app 401 — platform limitation, see Known limits). 1 PR(s) read live from the GitHub API instead."
  ]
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

The 49 run above is the **current live state** (4 Des 2026 04:16 WIB —
decision page linked, PR #1 MERGED and read live from the GitHub API).
The pre-link run (score 39, linkedPages 0, prsUnknown true, 5 findings)
is kept verbatim in `docs/evidence/` for history.

Note the `counts.openPullRequests: 0` above: PR #1 is MERGED, and a
merged PR is never deducted — the zero means "no open PRs", not "no PRs".
Since fix round 3 the panel reports PRs as "unavailable" instead of 0
when the read fails (`counts.prsUnknown`).

## Verified evidence (for the judge — everything below is a link, not a claim)

- **Deployed build:** deploy package HEAD 476e9f0e, deploy run 47209292069 (GitHub Actions, 4 Des 2026, 21/21 steps green) — https://github.com/HasanAsgap/shipcheck/actions/runs/47209292069. Unit tests 67/67 in CI: run 47196145654.
- **Unit tests:** 67/67 pass — `src/scoring.test.js` (28, incl. the live SHIP-1 baseline 49 / what-if 49 → 64 / PR deductions incl. GitHub-API), `src/github.test.js` (6), `src/trigger.test.js` (5), `src/urls.test.js` (7), `src/config.test.js` (7), `src/graph.test.js` (4), `src/history.test.js` (7), `src/prs.test.js` (3). CI runs them on every push/PR: `.github/workflows/test.yml`. The round-7 commit also carries `src/trigger.test.js` + `src/urls.js`, which a fresh clone of the previous HEAD was missing (it ran 66/66) — a clean clone of this head runs the full 67.
- **PolicyConfig (per-project weights + bands, KVS):** `src/config.js` (+ `src/config.test.js`, 7 tests); the settings UI is the "Project scoring settings" card on the Release Dashboard (`static/shipcheck/src/App.jsx`).
- **Panel frontend + dependency-graph SVG:** `static/shipcheck/src/App.jsx` (panel, gauge, WhatIfPanel, TrendPanel) + `src/graph.js` (`DependencyGraph`); see it live on SHIP-1 in the demo site — https://aldyfitry67.atlassian.net/browse/SHIP-1 (panel) and the Release Dashboard (`jira:projectPage`) on the SHIP project.
- **Teamwork Graph + Jira data layer:** `src/twg.js` (curated GraphQL, paging, retry) + `src/jira.js` (Jira/Confluence/dev-status reads; `collectReadiness` logs `readiness-computed`).
- **Drift trigger:** `src/trigger.js` (+ `src/trigger.test.js`); the manifest `trigger` module subscribes to `avi:jira:updated:issue` + `avi:jira:commented:issue` + `avi:jira:assigned:issue` + `avi:jira:created/deleted:issuelink` — verification steps in `docs/JUDGES.md`.
- **Live MCP evidence:** `docs/evidence/mcp-live-output-SHIP-1-round7.json` (4/4 tools, SHIP-1 49, what-if 49 → 64, source "twg+jira", run 4 Des 2026 04:16 WIB) + the terminal transcripts in the same folder. The round-4 file is the 39 pre-link state, kept for history. See `docs/evidence/README.md` for the era note.
- **Judge instructions:** `docs/JUDGES.md` — install on a clean site, seed data, expected numbers, trigger + PR verification steps, and the §8 audit map (every file the judge should read).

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
    shown in the panel ("linked from the issue, review state unverified") but NEVER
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
| Technological Implementation | Pure, unit-tested scoring engine (`src/scoring.js`, 67 unit tests across the suite incl. KVS history + PR-read guardrail + per-project config + dependency graph + remote-link PR parsing + GitHub-API PR read + live SHIP-1 baseline: 49 / what-if 49 → 64 / PR deductions) with hard gates + what-if simulation (MCP tool + interactive panel preview, both using the project's configured weights); Forge Custom UI + Rovo agent + `rovo:mcp` (4 tools) + `rovo:skill` module; KVS score history with TrendPanel (needs the `storage:app` scope, added fix round 4 — admin re-consent once after deploy); drift trigger `avi:jira:updated:issue` + `avi:jira:commented:issue` + `avi:jira:assigned:issue` + `avi:jira:created/deleted:issuelink` re-scores on every issue change, comment, assignment or link change; Teamwork Graph curated reads with a Jira-only fallback that never throws; PRs are read live from the GitHub API (optional read-only PAT on the dashboard, 5,000/hour) because dev-status rejects Forge tokens — unreadable PRs fall back to remote-link parsing (review state unverified, never deducted) |
| Design | One question per surface: issue panel answers "ship or not" in seconds (gauge + NO-GO gate banner + checklist with a next action per finding); dependency-graph SVG (epic ↔ blockers ↔ children, clickable nodes); project dashboard ranks epics lowest-first + per-project scoring settings; every finding names its evidence and a next action; interactive what-if preview and score trend in the panel |
| Potential Impact | Every release go/no-go meeting runs on this question; the score replaces gut feel with auditable evidence, and the what-if shows exactly which fix moves the number |
| Innovation / Idea | Gates, not vibes — the score is evidence, the gate is the decision; the same deterministic engine is the panel, the Rovo agent, and the MCP server, so an external agent asks the same question and gets the same answer; per-project PolicyConfig (weights + bands in KVS, tuned on the dashboard) instead of hardcoded weights; a drift trigger keeps the trend alive without anyone opening the panel |
| Presentation | Demo video v4 (~3:15, <5 min) with the 30 s head-to-head opening (live 49 vs frozen rivals) + the 33 s live MCP clip (1:35–2:08; SHIP-1 49 Not ready, what-if 49 → 64 — recorded at the live baseline 4 Des 2026, closing on real browser screenshots), live demo project on the demo site (SHIP-1 49) + seeded 2-epic demo fixtures (SHIP-12 86 Ready / SHIP-27 34 Not ready), `skill.md` + `rovo:skill` module so a third-party agent can try the tools in 2 minutes, and this README mapping; Public flip after re-judge ronde 7 + submit decision |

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
   4/4 on SHIP-1 (live baseline now 49, what-if 49 → 64; the pre-link run
   at score 39 is in `docs/evidence/` for history — see "Live MCP
   response examples" above).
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
7. **Drift trigger (G7)** — ✅ SHIPPED fix round 4, extended round 5,
   extended again round 6: `trigger` module
   `avi:jira:updated:issue` + `avi:jira:commented:issue` +
   `avi:jira:assigned:issue` + `avi:jira:created/deleted:issuelink`
   re-scores a changed issue (or a commented / assigned / linked one)
   and records a KVS snapshot, so the trend grows without anyone opening
   the panel. Read-only; needs the `storage:app` scope (G1). Round-5
   finding: the round-4 verification used a comment as the stimulus, but
   `updated:issue` fires on field changes ONLY (comments never fire it on
   Jira Cloud) — the comment event closes that gap. Round-6 verification
   (live, 3 Des 20:45–21:03 UTC): due-date change fired `updated:issue`
   (SHIP-2 score 67), assignment fired `assigned:issue` (SHIP-2 score
   82), link create/delete fired `created/deleted:issuelink` for both
   ends (SHIP-2 + SHIP-3, score 82). Production verification steps
   (change a field, wait 3+ min, look for `drift-trigger-done` +
   `readiness-computed` in the Forge logs) are in `docs/JUDGES.md`.
8. **Remote-link PR fallback (G2 layer C)** — ✅ SHIPPED fix round 4:
   when dev-status fails, PR URLs are parsed from the issue's remote
   links (`src/prs.js`); signals carry state UNKNOWN and are never
   deducted. The panel shows "linked from the issue, review state unverified".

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
