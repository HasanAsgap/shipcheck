# ShipCheck MCP — skill.md

Use this file to let a third-party agent ask ShipCheck whether a Jira work
item is ready to ship. ShipCheck is a Forge app (Codegeist 2026) that scores
release confidence 0–100 from Jira, Confluence, and Atlassian's Teamwork
Graph — with a deterministic, unit-tested formula, not an LLM guess.
Pull requests are read live from the GitHub API via the remote link on
the issue (Bitbucket/GitLab links are shown with review state unknown).

## Connect

- MCP endpoint: `https://mcp.atlassian.com/forge/cc9d2c11-d724-4221-b7a9-6d7ff4a09686`
- Auth: OAuth 2.1 (the server asks for a site + consent first).
- Prerequisite: the app must be installed on the site, and the site admin
  must enable external MCP exposure for it (Atlassian Administration →
  Apps → Sites → [site] → Connected apps → ShipCheck → enable the tools).
  Without that step external clients cannot connect; Rovo Studio can use
  the same tools without it.
- Source: https://github.com/HasanAsgap/shipcheck

## Tools (all read-only GET — they never write anything)

### get-readiness
"Is this work item ready to ship?" Returns the 0–100 score, the band
(Ready ≥80 / At risk 50–79 / Not ready <50), the hard gates, the top
findings, and the data source (`twg+jira` when Teamwork Graph
contributed, `jira-only` otherwise).

- Input: `{ "issueKey": "SHIP-27" }` (leave empty only when the caller
  already has a work item open on screen).
- Example output (verified against the real engine):
  ```json
  {
    "issueKey": "SHIP-27",
    "summary": "Billing migration",
    "status": "In Progress",
    "score": 34,
    "band": "Not ready",
    "gates": [
      { "id": "critical-blocker", "title": "1 critical blocker open", "detail": "SHIP-40: Payment provider sandbox down" }
    ],
    "source": "twg+jira",
    "identity": "user",
    "topFindings": [
      "blocker: 1 open blocker",
      "blocker: Due date passed (2026-11-20)",
      "medium: 6 of 12 child issues still open",
      "medium: 1 unapproved PR",
      "medium: No linked Confluence decision or spec page"
    ],
    "counts": { "children": 12, "openChildren": 6, "openBlockers": 1, "openPullRequests": 1, "linkedPages": 0 },
    "notes": ["Demo data — not your Jira."]
  }
  ```

### simulate-what-if
"What would the score be if we fixed X?" Re-runs the same deterministic
engine on assumed fixes and returns the score and band before and after,
the delta, and the assumptions applied. It writes nothing — the
simulation is computed, not guessed.

- Input: `{ "issueKey": "SHIP-27", "resolveBlockers": "SHIP-40", "approvePRs": "pr-9" }`
  (list inputs are comma-separated keys/ids; `linkDecisionPage` and
  `addTestEvidence` are booleans; at least one assumption is required —
  unknown keys are ignored).
- Example output (verified against the real engine): before
  `{ "score": 34, "band": "Not ready", "gates": [{ "id": "critical-blocker", ... }] }`,
  after `{ "score": 57, "band": "At risk", "gates": [] }`, `delta: 23`,
  `applied: ["Resolve blocker SHIP-40", "Approve PR pr-9"]`. Adding a
  fresh decision page and test evidence lifts it further to 76 (At risk).

### list-blockers
"What is blocking this work item?" Returns every linked "is blocked by"
issue with its full fields — key, summary, status, priority, and a real
Jira deep link — plus the count of open blockers. (Before fix round 8
this returned one prose summary per finding; the contract below is the
current one.)

- Input: `{ "issueKey": "SHIP-27" }`
- Example output:
  ```json
  {
    "issueKey": "SHIP-1",
    "score": 49,
    "band": "Not ready",
    "openBlockerCount": 1,
    "blockers": [
      { "key": "SHIP-5", "summary": "Payment provider sandbox down", "status": "To Do", "priority": "Highest", "url": "https://aldyfitry67.atlassian.net/browse/SHIP-5" }
    ],
    "identity": "user"
  }
  ```

### get-release-readiness
"How ready is this release?" Returns the release roll-up for one Jira
project: every fixVersion with its worst epic score and band (a release
is only as ready as its least-ready epic), plus the scored epics. Pass a
version name to score one release alone; an unknown version errors and
lists the known names. Epics with no fixVersion land in "Unreleased".

- Input: `{ "projectKey": "SHIP" }` or `{ "projectKey": "SHIP", "version": "Unreleased" }`
- Example output (verified live 4 Dec 2026): `{ "projectKey": "SHIP",
  "versions": [{ "name": "Unreleased", "worstScore": 49, "band":
  "Not ready", "openBlockers": 1, "openChildren": 2, "epics":
  ["SHIP-1"] }], "identity": "user" }`

## How the score works (summary — full model in src/scoring.js)

Start at 100, deduct per risk; every deduction is capped so no single
signal can zero the score alone. Open blocker −15 each (cap −45); share
of child issues still open up to −20; open unapproved PR −8 each
(cap −24); PR with failing checks −10 each (cap −20); PRs total cap
−30; due date passed −15; due within 3 days while work is open −8;
no linked Confluence decision/spec page −10; newest linked page older
than 180 days −8; no test evidence −8; assignee with >8 open items −5
each (cap −10); no activity in 14 days while work is open −5.

Hard gates (reported separately from the score — the score is evidence,
the gate is the decision): one open blocker with priority Highest or
Critical forces the band to Not ready whatever the score; any other open
blocker caps the band at At risk. Gates never change the numeric score.

## Permissions

Every read is permission-filtered for the person asking: Jira and
Confluence reads run as the viewing user first (Teamwork Graph reads run
as the user too), and the app identity is only a fallback for invocations
with no user at all. `get-readiness` returns `identity: "user"` when
every read ran as you — that field is the proof, not a claim. If a
source cannot be read, the answer says so in `notes` instead of
pretending there is nothing there.
