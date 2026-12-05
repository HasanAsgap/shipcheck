# MCP live evidence (external MCP, real Jira data)

These files are the verbatim output of live external-MCP sessions against
the demo site (aldyfitry67.atlassian.net). They are committed here because
a claim without a file is not evidence: the strongest MCP-proof bar in
this lane (SpendCheck's "29 Nov proof") has no file in its repo at all.

## Current run — era-49 (6 Dec 2026, round 28, post-deploy run 47542228372)

- `mcp-live-output-SHIP-1-round28.json` — post-deploy v8.2.0, get-readiness SHIP-1 49 Not ready, source "twg+jira", identity "user", structured findings 4 entries (first id open-blockers); the request-reviewer-approval guard refused with the exact "not enabled" error (Reviewer off for SHIP, no comment posted).
- `mcp-live-output-SBOX-1-round28.json` — post-deploy v8.2.0, SBOX-1 89 Ready; `reviewer: {enabled:true, source:"property"}` (the round-26 mirror intact).
- `mcp-live-output-SBOX-12-round28.json` — post-deploy v8.2.0, SBOX-12 37 Not ready; `reviewer: {enabled:true, source:"property"}` (the round-26 mirror intact).
- `mcp-whatif-SHIP-5-round28.json` — the REAL what-if from the same session: resolve SHIP-5 → 49 → 64 (+15), gate cleared, identity "user". Verifier: `mcp-client/mcp-verify-round28.mjs` (`[verify] PASSED`).

## Previous run — era-49 (5 Dec 2026, round 27, post-deploy run 47449128699)

- `mcp-live-output-SHIP-1-round27.json` — post-deploy v7.9.0, get-readiness SHIP-1 49 Not ready, source "twg+jira", identity "user", structured findings 4 entries (first id open-blockers); the request-reviewer-approval guard refused with the exact "not enabled" error (Reviewer off for SHIP, no comment posted).
- `mcp-live-output-SBOX-1-round27.json` — post-deploy v7.9.0, SBOX-1 89 Ready; `reviewer: {enabled:true, source:"property"}` (the round-26 mirror intact).
- `mcp-live-output-SBOX-12-round27.json` — post-deploy v7.9.0, SBOX-12 37 Not ready; `reviewer: {enabled:true, source:"property"}` (the round-26 mirror intact).
- `mcp-whatif-SHIP-5-round27.json` — the REAL what-if from the same session: resolve SHIP-5 → 49 → 64 (+15), gate cleared, identity "user".
- `mcp-request-live-round27.json` — the happy-path `--request` on disposable epic SBOX-37: status "requested", reviewer Hasan Asgap, score 65 "At risk", commentId 10037, mirror {ok:true, via:"user"}; the GovTimeline + panel display were verified in the browser; SBOX-37/SBOX-38 deleted after, baselines intact.
- `mcp-live-output-SBOX-39-9d.json` — §9d TWG multi-user demo (5 Dec, same deploy v7.9.0 / run 47449128699): get-readiness on disposable epic SBOX-39 → score 65 "At risk", source "twg+jira", `people[]` = 3 entries (Hasan Asgap 13 open, Test User 2 1, Test User 1 1), all `teamsOk: true` + `teamNames: ["ShipCheck Demo"]`; `reviewer: {enabled:true, source:"property"}`. The two other people are TEST accounts (aldyfitry67+test1/2@gmail.com), not colleagues.
- `mcp-request-live-9d.json` — §9d: the `--request` to a genuinely second person (Test User 1) on SBOX-39: status "requested", commentId 10038, `selfRequest: false`, mirror {ok:true, via:"user"}; the GovTimeline + panel display were verified in the browser (11.30.54); SBOX-39/40/41 deleted after, baselines intact. Probe scripts: local `mcp-client/probe-sbox39-9d.mjs` + `request-sbox39-9d.mjs` (that directory is not committed — it holds the MCP OAuth tokens).

## Previous run — era-49 (5 Dec 2026, round 22, post-deploy run 47427210872)

- `mcp-live-output-SHIP-1-round22.json` — post-deploy v7.4.0, all six tools on live SHIP-1 (49 Not ready, source "twg+jira", identity "user", 4 topFindings, gate critical-blocker SHIP-5, structured findings 4 entries with first id open-blockers; the request-reviewer-approval guard refused with the exact "not enabled" error — Reviewer off for SHIP, no comment posted). Raw response body, captured 5 Dec ~04:21 WIB, minutes after deploy run 47427210872; provenance: the `findings` field exists only since v7.4.0, and the scores match the deployed build.
- `mcp-whatif-SHIP-5-round22.json` — the REAL what-if from the same session: resolve SHIP-5 → 49 → 64 (+15), gate cleared, identity "user".

## Previous run — era-49 (5 Dec 2026, round 21, post-deploy run 47408973670)

- `mcp-live-output-SHIP-1-round21.json` — post-deploy v7.3.0, get-readiness on live SHIP-1 (49 Not ready, source "twg+jira", identity "user", 4 topFindings, gate critical-blocker SHIP-5). Raw response body, captured 5 Dec 02:35 WIB, minutes after deploy run 47408973670; provenance: the `teamsOk` field exists only since v7.3.0, and the scores match the deployed build.
- `mcp-live-output-SBOX-1-round21.json` — post-deploy v7.3.0, SBOX-1 89 Ready; `people`: Hasan Asgap, 12 open, teamNames [], `teamsOk: true`.
- `mcp-live-output-SBOX-12-round21.json` — post-deploy v7.3.0, SBOX-12 37 Not ready (critical-blocker SBOX-25); `people`: Hasan Asgap, 12 open, teamNames [], `teamsOk: true`.
- `mcp-whatif-SHIP-5-round21.json` — the REAL what-if from the same session: resolve SHIP-5 → 49 → 64 (+15), gate cleared, identity "user".
- `mcp-live-output-SHIP-1-round20.json` — post-deploy v7.2.0, all five tools on live SHIP-1 (get-readiness 49 Not ready, what-if 49 → 64, identity "user"), stamped v7.2.0 / run 47401908023.
- `mcp-whatif-SHIP-5-round20.json` — the REAL what-if from the same session: resolve SHIP-5 → 49 → 64 (+15), gate cleared, stamped v7.2.0 / run 47401908023.

## Previous run — era-49 (5 Dec 2026, round 19, post-deploy run 47395172627)

- `mcp-live-output-SHIP-1-round19.json` — post-deploy v7.1.0, all five tools on live SHIP-1 (get-readiness 49 Not ready, what-if 49 → 64, identity "user").
- `mcp-whatif-SHIP-5-round19.json` — the REAL what-if from the same session: resolve SHIP-5 → 49 → 64 (+15), gate cleared.
- `mcp-runbook-proof-round19.json` — the LIVE stale-runbook proof: SBOX-33 95 → 87 (−8, runbook older than the 1-hour SLA), v7.1.0.
- `mcp-live-output-SHIP-1-round18.json` — post-deploy v6.3.0, all five tools on live SHIP-1 (get-readiness 49 Not ready, what-if 49 → 64, identity "user").
- `mcp-whatif-SHIP-5-round18.json` — the REAL what-if from the same session: resolve SHIP-5 → 49 → 64 (+15), gate cleared.
- `mcp-live-output-SHIP-1-round17.json` — post-deploy v6.2.0, all five tools on live SHIP-1 (get-readiness 49 Not ready, what-if 49 → 64, identity "user").
- `mcp-whatif-SHIP-5-round17.json` — the REAL what-if from the same session: resolve SHIP-5 → 49 → 64 (+15), gate cleared.
- `mcp-live-output-SHIP-1-round16.json` — post-deploy v6.1.0, all five tools on live SHIP-1 (get-readiness 49 Not ready, what-if 49 → 64, identity "user").
- `mcp-whatif-SHIP-5-round16.json` — the REAL what-if from the same session: resolve SHIP-5 → 49 → 64 (+15), gate cleared.
- `mcp-live-output-SHIP-1-round15.json` — post-deploy v6.0.0, all five tools on live SHIP-1 (get-readiness 49 Not ready, what-if 49 → 64, identity "user").
- `mcp-whatif-SHIP-5-round15.json` — the REAL what-if from the same session: resolve SHIP-5 → 49 → 64 (+15), gate cleared.
- `mcp-live-output-SHIP-1-round14.json` — post-deploy v5.4.0, all five tools on live SHIP-1 (get-readiness 49 Not ready, what-if 49 → 64, identity "user").
- `mcp-whatif-SHIP-5-round14.json` — the REAL what-if from the same session: resolve SHIP-5 → 49 → 64 (+15), gate cleared.
- `mcp-live-output-SBOX-1-round14.json` — SBOX demo site, epic SBOX-1 ("Checkout revamp").
- `mcp-live-output-SBOX-12-round14.json` — SBOX demo site, epic SBOX-12 ("Billing migration") blocked by SBOX-25.
- `mcp-live-output-SHIP-1-round13.json` — previous deploy v5.3.0 (round 13, PR #43): same SHIP-1 49 Not ready state, identity "user".
- `mcp-whatif-SHIP-5-round13.json` — previous deploy v5.3.0 (round 13): resolve SHIP-5 → 49 → 64 (+15), gate cleared.

Previous run (round 12) files:

- `mcp-live-output-SHIP-1-round12.json` — structured output of all five
  tools on live SHIP-1: get-readiness 49 Not ready (source "twg+jira",
  identity "user", gate critical-blocker SHIP-5, prsUnknown false,
  linkedPages 1, prsFromRemoteLinks 0), list-blockers (1 blocker, full
  contract: key/summary/status/priority/real URL), list-missing-context
  (3 items, all with real URLs), simulate-what-if with the shared
  client's fixture (SHIP-40/pr-9: delta 0, as expected), and the NEW
  get-release-readiness roll-up (one group "Unreleased", worstScore 49,
  band Not ready, epics ["SHIP-1"]) plus the filtered call for version
  "Unreleased". The access token was obtained via an OAuth refresh_token
  grant with the SAME DCR client — no new registration, no browser
  consent needed (see `mcp-client/refresh-token.mjs`).
- `mcp-whatif-SHIP-5-round12.json` — the REAL what-if from the same
  session (run with a round-12 copy of `mcp-client/whatif-ship5.mjs`,
  because the shared client hardcodes the fixture; the copy only
  changes the output filename): resolve SHIP-5 → 49 → 64 (+15), gate
  cleared, identity "user".
- `fail-open-simulation-round12.json` — SIMULATION, not live Forge (the
  handler runs only inside Forge): the validator's fail-open paths run
  with the real pure functions (`decideShipGate`, `evaluateGateRead`)
  and stubbed Forge I/O — live read fails → allow + `ship-gate-fail-open`
  log; pipeline throws → allow + log; stale cache → allow; control case
  still blocks; block error carries the key only, never the cached
  summary (anti-leak). All 6 cases pass (see
  `scripts/simulate-fail-open.mjs`).

This closes the round-10 honest limit: the MCP tools now expose
fixVersions via `get-release-readiness` (the roll-up above), so the
multi-release grouping is no longer unit-tests-only.

## Previous run — era-49 (4 Dec 2026, round 11, post-deploy run 47235688446)

- `mcp-live-output-SHIP-1-round11.json` — structured output of all four
  tools on live SHIP-1: get-readiness 49 Not ready (source "twg+jira",
  identity "user", gate critical-blocker SHIP-5, prsUnknown false,
  linkedPages 1, prsFromRemoteLinks 0), list-blockers (1 blocker, full
  contract: key/summary/status/priority/real URL), list-missing-context
  (3 items, all with real URLs), simulate-what-if with the shared
  client's fixture (SHIP-40/pr-9: delta 0, as expected). The access
  token was obtained via an OAuth refresh_token grant with the SAME DCR
  client — no new registration, no browser consent needed.
- `mcp-whatif-SHIP-5-round11.json` — the REAL what-if from the same
  session (run with a round-11 copy of `mcp-client/whatif-ship5.mjs`,
  because the shared client hardcodes the fixture; the copy only
  changes the output filename): resolve SHIP-5 → 49 → 64 (+15), gate
  cleared, identity "user".

## Previous run — era-49 (4 Dec 2026, round 10)

- `mcp-live-output-SHIP-1-round10.json` — structured output of all four
  tools on live SHIP-1: get-readiness 49 Not ready (source "twg+jira",
  identity "user", gate critical-blocker SHIP-5, prsUnknown false,
  linkedPages 1, prsFromRemoteLinks 0), list-blockers (1 blocker, full
  contract: key/summary/status/priority/real URL), list-missing-context
  (3 items, all with real URLs), simulate-what-if with the shared
  client's fixture (SHIP-40/pr-9: delta 0, as expected). The access
  token was obtained via an OAuth refresh_token grant with the SAME DCR
  client — no new registration, no browser consent needed.
- `mcp-whatif-SHIP-5-round10.json` — the REAL what-if from the same
  session (run with `mcp-client/whatif-ship5.mjs`, because the shared
  client hardcodes the fixture): resolve SHIP-5 → 49 → 64 (+15), gate
  cleared, identity "user".
- `rollup-live-round10.json` — the Release roll-up computed by the real
  `groupEpicsByVersion` (src/versions.js) in Node against the live
  SHIP-1 row from the round-10 MCP call: single "Unreleased" group,
  worst score 49, band Not ready. Honest limits are stated in the file:
  the MCP tools do not expose fixVersions, so this run groups by the
  MCP-visible row (versions: []); the multi-release grouping is covered
  by src/versions.test.js (5 tests).

## Previous run — era-49 (4 Dec 2026, post-deploy, round 9)

- `mcp-live-output-SHIP-1-round9.json` — structured output of all four
  tools on live SHIP-1: get-readiness 49 Not ready (source "twg+jira",
  identity "user", gate critical-blocker SHIP-5, prsUnknown false,
  linkedPages 1, prsFromRemoteLinks 0), list-blockers (1 blocker, full
  contract: key/summary/status/priority/real URL), list-missing-context
  (3 items, all with real URLs), simulate-what-if with the shared
  client's fixture (SHIP-40/pr-9: delta 0, as expected). The access
  token was obtained via an OAuth refresh_token grant with the SAME DCR
  client — no new registration, no browser consent needed.
- `mcp-whatif-SHIP-5-round9.json` — the REAL what-if from the same
  session (run with `mcp-client/whatif-ship5.mjs`, because the shared
  client hardcodes the fixture): resolve SHIP-5 → 49 → 64 (+15), gate
  cleared, identity "user". (Note: re-run in round 10 with identical
  values 49 → 64; the round-10 copy is
  `mcp-whatif-SHIP-5-round10.json`.)
- `mcp-live-output-SHIP-1-round9-predeploy.json` — the same 4/4 tools
  run BEFORE the deploy (same numbers: SHIP-1 49, identity "user"), so
  the deploy changed nothing live.

## Previous run — era-49 (4 Dec 2026, post-deploy)

- `mcp-live-output-SHIP-1-round8.json` — structured output of all four
  tools on live SHIP-1: get-readiness 49 Not ready (source "twg+jira",
  identity "user", gate critical-blocker SHIP-5, prsUnknown false,
  linkedPages 1, prsFromRemoteLinks 0), list-blockers (1 blocker, full
  contract: key/summary/status/priority/real URL), list-missing-context
  (3 items, all with real URLs), simulate-what-if (resolve SHIP-5:
  49 → 64, +15, gate cleared). The access token was obtained via an
  OAuth refresh_token grant with the SAME DCR client — no new
  registration, no browser consent needed.
- `mcp-terminal-session-round8.txt` — the verbatim terminal transcript
  of the same session, plus the recorded pty session behind the v5
  video clip (14.0 s, exit 0).

## Previous run — era-49 (4 Dec 2026 04:16 WIB)

- `mcp-live-output-SHIP-1-round7.json` — structured output of all four
  tools on live SHIP-1: get-readiness 49 Not ready (source "twg+jira",
  gate critical-blocker SHIP-5, prsUnknown false, linkedPages 1,
  prsFromRemoteLinks 0), list-blockers (1 blocker), list-missing-context
  (3 items), simulate-what-if (resolve SHIP-5: 49 → 64, +15).
- `mcp-terminal-transcript-v4-round7.txt` — the raw terminal transcript of
  the same session (get-readiness + list-blockers + list-missing-context).
- `mcp-terminal-transcript-v4-whatif-ship5-round7.txt` — the raw terminal
  transcript of the simulate-what-if call in the same session.

## Historical run — era-39, pre-link (3 Dec 2026 ~22:15 WIB)

- `mcp-live-output-SHIP-1-round4.json` — structured output of all four
  tools on live SHIP-1: get-readiness 39 Not ready (source "twg+jira",
  gate critical-blocker SHIP-5, prsUnknown true, linkedPages 0),
  list-blockers (1 blocker), list-missing-context (4 items),
  simulate-what-if (resolve SHIP-5: +15, pre-link baseline).
- `mcp-terminal-transcript-v4-round4.txt` — the raw terminal transcript of
  the same session (get-readiness + list-blockers + list-missing-context).
- `mcp-terminal-transcript-v4-whatif-ship5-round4.txt` — the raw terminal
  transcript of the simulate-what-if call in the same session.

Era note: the round-4 run is the PRE-LINK state (score 39) — the
Confluence decision page was linked to SHIP-1 after that run, lifting the
live baseline to 49 (what-if 49 → 64). The numbers there are historical,
not the current baseline; they are kept verbatim because they are the
recorded evidence. The round-4 MCP token expired 01:40 WIB 4 Dec 2026;
the round-7 run re-recorded the same tools at the live 49 baseline.

No secrets: the transcripts contain only tool outputs (issue keys, scores,
counts). No tokens.
