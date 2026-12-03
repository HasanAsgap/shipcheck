# MCP live evidence (external MCP, real Jira data)

These files are the verbatim output of a live external-MCP session against
the demo site (aldyfitry67.atlassian.net), 3 Dec 2026 ~22:15 WIB — before
the round-4 code was deployed, while the MCP token was still valid
(expired 01:40 WIB 4 Dec 2026). They are committed here because a claim
without a file is not evidence: the strongest MCP-proof bar in this lane
(SpendCheck's "29 Nov proof") has no file in its repo at all.

- `mcp-live-output-SHIP-1-round4.json` — structured output of all four
  tools on live SHIP-1: get-readiness 39 Not ready (source "twg+jira",
  gate critical-blocker SHIP-5, prsUnknown true, linkedPages 0),
  list-blockers (1 blocker), list-missing-context (4 items),
  simulate-what-if (resolve SHIP-5: 39 → 54, +15).
- `mcp-terminal-transcript-v4-round4.txt` — the raw terminal transcript of
  the same session (get-readiness + list-blockers + list-missing-context).
- `mcp-terminal-transcript-v4-whatif-ship5-round4.txt` — the raw terminal
  transcript of the simulate-what-if call in the same session.

Era note: this run is the PRE-LINK state (39) — the Confluence decision
page was linked to SHIP-1 after this run, lifting the live baseline to 49
(what-if 49 → 64). The numbers here are historical, not the current
baseline; they are kept verbatim because they are the recorded evidence.
A 49-era re-record needs a fresh OAuth consent (the MCP token expired);
it does not re-register the DCR client.

No secrets: the transcripts contain only tool outputs (issue keys, scores,
counts). No tokens.
