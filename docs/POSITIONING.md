# ShipCheck — Positioning vs the verified rivals (fix round 9, 4 Dec 2026)

What this is: the honest map of the release-readiness field ShipCheck
actually competes in, grounded ONLY in what was read — Devpost pages,
public repos, and the rivals' own words. Anything not read is marked
"not verified". The "7 ShipCheck-named Codegeist entries" count from
earlier rounds is NOT verified: a name search on 4 Dec 2026 found TWO
clear Codegeist release-readiness rivals by that name (below). Do not
repeat the count of 7.

## The two ShipCheck-named rivals (verified 4 Dec 2026)

### 1. Ship-Check — Devpost, published 24 Nov 2026
https://devpost.com/software/ship-check-m7lfup (read 4 Dec 2026)

- A Forge app + Rovo agent that audits a Jira release before it ships.
  Four checks, one verdict (RED / AMBER / GREEN):
  1. Open blockers — issues in the release version unresolved with
     Blocker/Critical/Highest priority, or blocked by an unresolved
     issue (JQL + issue links). Any hit is RED.
  2. Unreviewed pull requests — Bitbucket PRs linked to release issues
     with no approval or open review tasks, read through Jira
     development info. Any hit is RED.
  3. Missing release notes — no Confluence page for the release
     version, or an empty one. AMBER; the agent offers to draft the
     page from the resolved issues.
  4. Owners on leave — release issue assignees and approvers who are
     away. AMBER, with a named backup owner suggestion.
- Every finding lists its issue, PR or page link, its owner, and the
  exact next action. Two surfaces (Jira project page + Rovo agent)
  delegate to one shared check module, "so the verdict never differs
  between the chat answer and the report".
- Video on the page: https://www.youtube.com/embed/rn28WcQCjys
  (NOT watched — the video's content is unverified).
- What the page itself shows: NO live numbers, NO test count, NO
  screenshots in the fetched text. The description is a claim of
  functionality, not evidence of live output.
- What it has that ShipCheck does not: Bitbucket PRs (ShipCheck cannot
  read them — Jira dev-status returns 401 for Forge tokens, and
  graph:connector needs a scope this app does not hold); a
  release-notes drafting action; owners-on-leave with backup
  suggestions; a per-version (not per-epic) scope.
- What ShipCheck has that it does not: a deterministic 0–100 score
  with per-project weights (not just a verdict); a what-if simulator;
  score history / trend; a workflow validator that can actually REFUSE
  the move to Done (Ship-Check's verdict is advisory only — nothing in
  the page says it stops a ship); MCP tools; live GitHub PR reads;
  Confluence decision-page linking; Teamwork Graph context.

### 2. ShipCheck — slowwwkiss (kazunft), dev.to, published 27 Nov 2026
http://dev.to/kazunft/i-built-a-release-checklist-that-lives-inside-jira-3m24
(read 4 Dec 2026). Code: https://github.com/slowwwkiss/shipcheck

- A Forge app that turns release readiness into a checklist inside
  Jira. Three checks per version: whether any issue blocks it, whether
  every issue has an owner, and whether each issue has test evidence.
  A project page runs the check for a whole version and lists every
  finding with its issue; an issue panel runs the same check for one
  issue.
- Deterministic engine, no LLM calls. Three read-only MCP tools
  (get-release-readiness, get-issue-blockers, list-open-blockers) that
  call the same engine as the panels. Tests 17/17, manifest validates
  clean.
- THEIR OWN ADMISSION (verbatim from the article): "this demo tenant
  runs Jira Free, and Rovo Studio is not included on the free plan, so
  I could not show a live Rovo call. The tools are declared and
  lint-clean, and they call the same engine as the panels."
- The article's text shows NO live numbers and NO screenshots of live
  output (the fetched text carries no images of the panel).
- What it has that ShipCheck does not: a per-version scope (ShipCheck
  scores per epic; the Release Roll-up in round 9 groups epics by
  fixVersion, which closes most of this gap).
- What ShipCheck has that it does not: a 0–100 score with weights;
  what-if; score history; a workflow validator; live GitHub PR reads;
  Confluence decision-page linking; Teamwork Graph context; 115 unit
  tests (vs 17); a live Rovo/MCP proof on a real site (identity
  "user", SHIP-1 49, what-if 49 → 64).

## The strongest rival overall (verified round 8, from its Devpost page + video; repo not found)

### 3. Shipcast — Chetan Basuray, Devpost 26 Nov 2026
- Score + workflowValidator + graph:connector + MCP. 148 tests.
  Bitbucket PRs without manual Web Link pasting (via graph:connector).
  Release forecast page. One-click demo loader.
- Still ahead of ShipCheck on: Bitbucket coverage, the demo loader
  (ShipCheck's panel has "View demo data" fixtures only — a real
  loader needs write:jira-work, which this app does not hold), and the
  release forecast view (ShipCheck's Release Roll-up is the closest
  answer, and it is new in round 9).
- ShipCheck ahead on: live MCP evidence with identity "user" and a
  full list-blockers contract; GitHub PRs read live from the API;
  Confluence decision-page linking; the what-if simulator; score
  history; the cold-start fix (live discovery at transition time).

## Adjacent rivals (deep-dive, direct GitHub reads — see ~/workspace/research/ANALISIS-MENDALAM-SAINGAN-TERBERAT-20261204.md)

### 4. Gatekeeper — Devpost-verified 19 Nov 2026
- 169 tests, a 12-rule gate, a SHA-256 audit chain. BUT it is a JSM
  incident-triage app, NOT release readiness — a different problem.
  The earlier "contradictory docs" claim about it is RETRACTED: the
  judge was right, the README carries no such phrase now and LIMITS.md
  is a 404. Do not repeat that claim.

### 5. dmholr — frozen 34 days (HEAD 31 Oct 2026)
- Score is an unweighted mean with NO enforcement: 7 pass + 1 fail =
  score 88 but HOLD. Read-only.
- CAVEAT: the round-7 judge could not find dmholr or Spec-to-Code in
  Google's index of Devpost Codegeist 2026 or GitHub. "Not indexed" is
  not "absent" — the deep-dive findings stand on direct GitHub reads,
  but do not cite them as if they were indexed Devpost entries.

### 6. Spec-to-Code — frozen 19 days
- Stale production + inconsistent numbers (102 `test(` in code vs
  docs claiming 72/72). Same indexing caveat as dmholr.

## What Field 5 may and may not claim

- MAY claim (verified): "No other ShipCheck-named entry shows its
  engine working on real data like this — on the pages as read."
  Ship-Check's Devpost page shows no live numbers; slowwwkiss's
  article shows no live numbers and states no live Rovo call could be
  shown. ShipCheck's evidence is live: SHIP-1 49 on a real site,
  what-if 49 → 64, MCP identity "user", 115/115 tests, deploy green.
- MAY NOT claim: that the m7lfup VIDEO shows no live output (it was
  not watched), or that there are exactly 7 ShipCheck-named entries
  (only 2 verified by name search), or anything about Gatekeeper's
  docs (retracted).

## Remaining honest gaps (round 9)

- No Bitbucket coverage (Ship-Check and Shipcast both have it).
  Closing it needs graph:connector — a scope + re-consent decision,
  not a code change.
- No one-click demo loader (Shipcast has it). Needs write:jira-work.
- The validator is live-tested only by its unit tests + the Forge
  manifest; a real Jira transition test needs a Jira API token + a
  project admin (see docs/JUDGES.md §9 — the blocker is documented,
  not faked).
- The Release Roll-up is new in round 9 and has not been seen live
  yet (it ships with this deploy).
