# Demo seed — reproduce the video in minutes

ShipCheck scores whatever is in your Jira. To demo it the way the video does,
create a project with two epics: one that is nearly ready, one that is not.
Expected scores below were computed by running the real scoring engine
(`src/scoring.js`) on the matching sample data in
`static/shipcheck/src/demo-fixtures.js`.

## 0. Prerequisites

- A Jira Cloud developer site with a project (any template). Note the project key below as `SHIP`.
- ShipCheck installed on that site (see README.md "Install / test").
- A Bitbucket (or GitHub) repo linked to Jira for the PR signals. If you skip
  the repo link, PR deductions simply do not fire and the scores below will be
  a few points higher — the demo still works.

## 1. Epic A — "Checkout revamp" (SHIP-12): expected score 86, Ready

1. Create an Epic `SHIP-12`, summary "Checkout revamp", status In Progress,
   due date 10 Dec 2026.
2. Create 10 child stories under it; close 7, leave 3 open (In Progress / To Do).
   - One of the closed children must be a test task: summary "Add checkout
     regression tests", label `qa`. (This is the test-evidence signal.)
3. Create 3 pull requests against the child branches; merge 2, leave 1 open
   **without an approval**. (Costs −8.)
4. In Confluence, create a page "Decision: new checkout flow" and link it from
   SHIP-12 (issue → ... → Link → Confluence page). Keep it recently updated.
5. Keep every assignee under 8 open items.

Why 86: 3 of 10 children open (−6) + 1 unapproved PR (−8). Everything else passes.

## 2. Epic B — "Billing migration" (SHIP-27): expected score 34, Not ready

1. Create an Epic `SHIP-27`, summary "Billing migration", status In Progress,
   due date **20 Nov 2026** (in the past — overdue, −15).
2. Create 12 child stories; close 6, leave 6 open (−10).
3. Create one issue `SHIP-40` "Payment provider sandbox down" (Highest) and
   link it to SHIP-27 as **"is blocked by"** (−15).
4. Create 1 pull request, leave it open **without an approval** (−8).
5. Link **no** Confluence page (−10) and create **no** test task or test page (−8).
6. Keep assignees under 8 open items and activity recent, so no other deductions fire.

Why 34: −15 blocker, −10 open children, −8 PR, −15 overdue, −10 no decision
page, −8 no test evidence = −66 from 100.

## 3. What to show

1. Open SHIP-12 → ShipCheck panel: gauge **86, Ready**, two findings, each
   with evidence link + next action.
2. Open SHIP-27 → gauge **34, Not ready**, six findings in severity order.
   Click the blocker finding.
3. Open the project page → ShipCheck dashboard: epics sorted by score,
   SHIP-27 at the top (lowest first).
4. In Rovo chat: "Is SHIP-27 ready to ship?" → the agent calls get-readiness
   and answers 34 / Not ready with the top blockers.
5. If the site has no Rovo/TWG (free plan), say so on camera: the panel shows
   "Jira only" as its source and the same scores come from Jira data alone.
   The Rovo part can be shown from the Standard/Premium trial site instead.

## 4. No live data? Use demo mode

If the panel cannot reach Jira (or the site is empty), click **"View demo data"**
in the panel. It renders SHIP-12 (86) and SHIP-27 (34) from the bundled
fixtures with a clear "DEMO DATA — sample epics, not your Jira" banner. The
scores are computed by the same engine, not hard-coded.
