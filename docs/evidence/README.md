# MCP live evidence (external MCP, real Jira data)

These files are the verbatim output of live external-MCP sessions against
the demo site (aldyfitry67.atlassian.net). They are committed here because
a claim without a file is not evidence: the strongest MCP-proof bar in
this lane (SpendCheck's "29 Nov proof") has no file in its repo at all.

## Current run — era-49 (4 Dec 2026, round 11, post-deploy run 47235688446)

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
