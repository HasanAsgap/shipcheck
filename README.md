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
overloaded owner, an overdue date — each with a link and a next action.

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
hidden weights, no black box. A finding always names its evidence and the next
action, e.g. "Resolve SHIP-40 before shipping."

## Architecture (text diagram)

```
Jira issue panel / project page (Custom UI, React + Vite)
        │  invoke('getReadiness' / 'getProjectReadiness')
        ▼
Forge resolver (src/index.js)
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
src/scoring.js — computeReadiness(input) → { score, band, findings, breakdown }

Rovo agent "ShipCheck" (rovo:agent + 3 GET actions) and MCP (rovo:mcp)
expose the same three tools: get-readiness, list-blockers, list-missing-context.
```

Why Teamwork Graph is the core, not a bolt-on: assignee overload and recent
collaborator context come from the graph (permission-filtered for the viewer),
which Jira REST alone cannot answer. The panel still renders a score without
it, so judges can test the app on a site without a paid Rovo/TWG plan.

## What is in this repo

| Path | What it is |
|---|---|
| `manifest.yml` | Modules, scopes, `app.rovo` metadata. App id is a placeholder (see below). |
| `src/index.js` | Custom UI resolvers + 3 Rovo action handlers |
| `src/jira.js` | Jira/Confluence/dev-status data layer |
| `src/twg.js` | Teamwork Graph client (curated queries, paging, retry) |
| `src/scoring.js` + `src/scoring.test.js` | Scoring engine + 12 unit tests |
| `static/shipcheck/` | React frontend (Vite). Score gauge, checklist, dashboard table, clearly-labelled demo mode |
| `prompts/prompt.md` | Rovo agent prompt |
| `scripts/validate-manifest.mjs` | Local structural check (stand-in for `forge lint`, which needs login) |
| `docs/DEMO-SEED.md` | How to build the 2-epic demo project in minutes |
| `docs/VIDEO-SCRIPT.md` | Full demo-video script, timed to ~3:45 (limit <5 min) |
| `docs/DEVPOST-DRAFT.md` | Submission text: title, description, testing instructions |
| `scripts/seed-demo.mjs` | Seeds the SHIP demo project via Jira/Confluence REST (`npm run seed`, `--dry-run` to preview) |

## Run the checks (no login needed)

```bash
export XDG_CONFIG_HOME=/tmp/forge-config   # VM workaround, see below
npm install
npm test          # 12 unit tests, scoring engine
npm run validate  # manifest structure + cross-references
cd static/shipcheck && npm install && npm run build   # frontend → static/shipcheck/build
```

## Install / test on a real site — STILL BLOCKED, needs a human

> **Status 26 Nov 2026 (23:16 WIB): code complete and verified locally
> (npm test 12/12, manifest validator 0 errors). Dev site is live:
> https://aldyfitry67.atlassian.net (Jira + Confluence + JSM). NOT deployed yet —
> still blocked on the Atlassian API token (AL to create, then Secure Vault),
> then: forge register → forge lint → forge deploy → installation link → video
> → submit. No installation link or video exists yet.**

1. **Forge login** — in a browser: `forge login` (or set `FORGE_EMAIL` +
   `FORGE_API_TOKEN`, Atlassian API token from id.atlassian.com). Never put a
   token in a file or chat; use Secure Vault. In this VM also run first:
   `export XDG_CONFIG_HOME=/tmp/forge-config && forge settings set usage-analytics false --non-interactive`
   (plain `forge` fails with `EPERM chown .../.config/...` here).
2. **Real app id** — `forge create` registers the app and writes its id into
   `manifest.yml` (current id is the zero-UUID placeholder). Or
   `forge register` this folder, then replace the placeholder id.
3. **Dev site** — free Atlassian Cloud developer site (go.atlassian.com/cloud-dev).
   For the Rovo agent + Teamwork Graph bonus path you need a Standard/Premium
   trial (Rovo is paid-only) and an **organization admin** to install, because
   graph scopes are admin-approved.
4. **Deploy + install** — `cd static/shipcheck && npm run build` (regenerates
   `static/shipcheck/build`, the resource the manifest points to), then
   `forge deploy -e production`, then in the developer console: Distribution → Sharing → Jira, and copy the **installation link**
   (that link is what judges use; do NOT pick "Sharing within organization").
5. **Lint for real** — `forge lint` in CLI 16 requires login; it could not be
   run here (see build log). Run it right after login and fix anything it flags
   before submitting.
6. **Demo data** — run `npm run seed` (scripts/seed-demo.mjs; needs
   JIRA_SITE/JIRA_EMAIL/JIRA_API_TOKEN env vars) or follow `docs/DEMO-SEED.md`
   by hand (2 epics: SHIP-12 ≈ 86 Ready, SHIP-27 ≈ 34 Not ready).
7. **Video (<5 min, public YouTube)** — full script in `docs/VIDEO-SCRIPT.md`
   (outline below).
8. **Submit on Devpost** — category Apps for Software Teams, bonus Best
   app with Atlassian MCP, installation link + video + description.
   Full copy-paste text: docs/DEVPOST-FINAL.md. Checklist:
   docs/SUBMIT-CHECKLIST.md.
   Deadline: **22 Dec 2026 12:00 PT = 23 Dec 03:00 WIB**.

## 90-second video script outline (for the <5 min demo)

- 0:00–0:10 — The problem: "Every release, the same meeting: is this epic actually ready?" Show a Jira epic with 12 children, no clear answer.
- 0:10–0:35 — Open the ShipCheck panel on SHIP-12: score **86, Ready**, gauge + checklist. Click into the one unapproved PR finding.
- 0:35–0:55 — Switch to SHIP-27: score **34, Not ready**. Walk the findings top-down: 1 open blocker, 6 of 12 children open, overdue, no decision page, no test evidence.
- 0:55–1:15 — Project dashboard: all epics sorted by score, lowest first. Then Rovo chat: "Is SHIP-27 ready to ship?" — agent answers from the same score.
- 1:15–1:30 — How it works (10 s): Teamwork Graph for people/workload context, Jira REST for issues/PRs/pages, score falls back to Jira-only without TWG. Then the live MCP clip (25–35 s, see docs/VIDEO-SCRIPT.md MCP addendum). Close with the install link + "Apps for Software Teams, Best app with Atlassian MCP".
