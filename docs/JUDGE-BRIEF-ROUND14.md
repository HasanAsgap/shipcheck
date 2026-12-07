# ShipCheck — Re-judge brief, round 14 (for Neon — Temporary chat, Thinking High)

> UPDATED 6 Dec 2026 ~22:00 WIB (v8.2.0 live + video v9 PUBLIC + fresh MCP
> round-32 evidence + v8 conflict RESOLVED). Replaces the 16:45 version:
> that version wrongly said "v8 was never uploaded" — live check 6 Dec
> ~22:00 WIB proves v8 WAS uploaded 5 Dec ~03:21 WIB as
> https://youtu.be/DDan8bwMN2Q (Public; titled "ShipCheck v7.3.0 — ..."
> because v8 is a recut of v7.3.0 footage — title + description match
> VIDEO-V8-FINAL §6 verbatim). Do NOT use the 5 Dec or 16:45 versions.
> Parent pastes this brief into a Neon Temporary chat (Thinking: High) and
> pastes back the verdict. Do NOT paste a raw YouTube URL into the judge
> chat (per the round-22 rule — the video is referenced by version +
> Devpost field, not by link).
> Judge history: Neon round 12 — 81/100 NO-GO; Neon round 13 — 78/100 NO-GO
> (5 Dec 03:22–03:27 WIB — v8 had been uploaded ~03:21, one minute before
> round 13 started, but the judge scored the v7 video linked in Field 10).
> Judge scores are a measurement of what to improve, never a reason to skip
> submitting.

## The brief (paste from here)

You are judging a Codegeist 2026 entry as the contest judge. Score it
strictly against the official Codegeist rubric — Technical Implementation,
Design & User Experience, Impact, Innovation, Presentation — each out of 20,
total out of 100. Give per-category scores, every deduction with its points,
a GO / NO-GO verdict against submitting as-is, and win-chance estimates for
(1) the category "Apps for Software Teams" 1st place and (2) the bonus prize
"Best app with Atlassian MCP". Then list the top 5 fixes, ranked by points
they would recover. Do not be generous: a deduction you cannot verify from
the materials below stays a deduction.

**Entry:** ShipCheck — Release Confidence for Jira. One number per Jira epic
(0–100 release-confidence score + Ready / At risk / Not ready band), with
every deduction naming its evidence and next action; a project dashboard
ranking epics lowest-first; a Rovo agent answering the same questions in
chat; a ship-gate workflow validator (warn default, block on request,
fails open); and a second-person approval flow (Reviewer Mode).

**Repo (public):** https://github.com/HasanAsgap/shipcheck — HEAD main
ca1f40b (6 Dec 2026 09:46 UTC, docs #101: brief refresh + MCP round-31
evidence). Live build: v8.2.0, tests 330/330, 16 scopes, 6 MCP tools,
deployed by "Deploy ShipCheck to Forge" run 47542228372 (status completed,
conclusion success, head 0396beb — deploy package rebuilt from main
5dc2909, 5 Dec 2026 16:28 UTC). The three commits after 5dc2909 (732d08f,
b3dd994, ca1f40b) touch only the demo seeder + docs/evidence — the deployed
app code is identical to main HEAD. CI: Test ShipCheck run 47634870594
success on ca1f40b; local re-run 6 Dec ~22:00 WIB: 330/330, 0 fail.

**Install (live, Sharing with anyone, product Jira):**
https://developer.atlassian.com/console/install/cc9d2c11-d724-4221-b7a9-6d7ff4a09686?signature=AYABeNeizvNcIAvIwTVD7tmsFXMAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB8OwMalr%2F2HUuFX7rRsZ3dwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLLbCjgr97r9t%2Fp3LgIBEIA7sG%2BiYgVLezvH%2F0BKZct5ilcPARXwH1oSdZMYMtahUGkLhUMM3j2AI8TQjRItvWplPC8tjODZnpSOSMsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH7IgIfmXL6tG7oSDGCDYCNAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM%2BsUnXzQXKG3qNgUUAgEQgDsrGR7Pe3So%2ByTupI88qP2cLHlvnU6%2FCtgdQTVJDO4%2Fc%2FAx0RmMZ83sUtNdYmLULDBPnzf1p%2B6zGKJBgwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZiEsZY1qHvkclMM%2FrhgF1MAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzgTvbO4Yjgq64MfdwCARCAO0hwGh%2F2jcdvHwc0KTu%2BCFPAg8Frd9Mh6gAHHreG6RQL1naiYQ6VZ3cOj5VTap5gJEeLAW0y0JdrXBn6AgAAAAAMAAAQAAAAAAAAAAAAAAAAADIWHLtr9%2F3borbF9dbRDev%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADILUcmtlrtsB3CrkivKU6Sbm%2B1I9ZjBp5yXDRbZXmyNi%2BLWrIo0VEeiogEwzdFTzobdG2y6XKRpT4sxlzkkfWhaJZ0%3D&product=jira

**Video — read carefully, earlier drafts were wrong here:** the Devpost
draft Field 10 still points at **v7, Public on YouTube** (2:23 —
https://youtu.be/3HfhfdXQhaU); the swap happens at submit time, target
18 Dec. **v8 WAS uploaded** 5 Dec ~03:21 WIB as https://youtu.be/DDan8bwMN2Q
(Public, titled "ShipCheck v7.3.0 — ..." — v8 is a recut of v7.3.0
footage; title + description match `VIDEO-V8-FINAL-20261205.md` §6
verbatim, verified live 6 Dec ~22:00 WIB). **v9 is PUBLIC since 6 Dec
18:47 WIB** — https://youtu.be/Far7POpOAdc (188.70 s / 3:09, 1920x1080,
H.264, 6,641,614 bytes, sha256
07851b8a067a78bebd27daa7550bb6d73f88144fe8d1948105892e4fcdb185e9, v8.2.0,
4 chapters, live Jira pixels + 3 rival-gap segments; description states
the honest notes: SEV-1 beat labelled simulation/replay of the 4 Dec
live test, after-cut 89 → 95 labelled live-engine simulation). Judge v9
as the live submission video; judge v7 as the current Field 10 video.

**Submission draft:** `docs/DEVPOST-FINAL.md` in the repo (Fields 1–12 +
Verification table — NOTE: Field 10 still points at the v7 URL while the
text names newer videos; the swap to the v9 URL happens at submit time,
target 18 Dec). Full judge notes: `docs/JUDGES.md` (Rounds 22–28, §9d).
Video shot history: `docs/VIDEO-SCRIPT.md`.

**MCP — read this before scoring Tech (two round-13 premises were wrong):**
`rovo:mcp` IS declared in `manifest.yml` — current file, line 177, key
`shipcheck-mcp`, listing all six tools: get-readiness, list-blockers,
list-missing-context, simulate-what-if, get-release-readiness,
request-reviewer-approval. (An older judge note cited lines 137–145; the
file has grown since — the module is the same one, now at line 177.
`rovo:agent` is at line 15, `rovo:skill` at line 190.) The MCP server is
live at `https://mcp.atlassian.com/forge/cc9d2c11-d724-4221-b7a9-6d7ff4a09686`
(app id cc9d2c11-d724-4221-b7a9-6d7ff4a09686). Do NOT mark the entry down
for a missing `rovo:mcp` — verify it in the manifest instead.

**Live baselines (verified post-deploy, FRESH independent round-36 re-run, 7 Dec 10:55 WIB, v8.5.0, deploy run 47711705511):**
SHIP-1 Epic 49 Not ready (blocker SHIP-5; what-if resolve SHIP-5: 49 → 64,
gate clears); SBOX-1: 81 Ready (was 89 in rounds 32–35 — moved by the
due-soon deduction, fixed −8 within 3 days of the 2026-12-10 due date;
no code change, no Jira edit, all other findings identical; stable at 81
until 10 Dec). SBOX-12: 37 Not ready. Reviewer Mode ON for
SBOX; the `--request` guard correctly refuses SHIP-1 ("not enabled", no
comment posted). SHIP-1 must never be moved to Done. Evidence:
`docs/evidence/mcp-live-output-SHIP-1-round36.json`,
`mcp-whatif-SHIP-5-round36.json`, `mcp-live-output-SBOX-1-round36.json`,
`mcp-live-output-SBOX-12-round36.json`, `mcp-tools-round36.json`
(8/8 tools, identity "user", source "twg+jira"). Round 35 (6 Dec 22:46
UTC) showed SHIP-1 49, SBOX-1 89, SBOX-12 37; only SBOX-1 moved, by the
calendar, not the code.
**Clean site** (shipcheck-clean-test.atlassian.net): install proven 5 Dec
(KAN-4 epic 82 Ready, TWG unavailable — org permission); seeder now takes
a `site` input (round 28) and the clean-site seed run 47626250834 succeeded
6 Dec 15:07 WIB — Confluence page "Decision: new checkout flow" created
(page 66025) + linked to SBOX-1. Browser panel reading (6 Dec, after the
seed): SBOX-1 clean site **89 Ready, 1 linked page, 3/10 child issues open,
0 open blockers, 0 open PRs** — identical seeded data to the demo site, so
the same score is expected. NOTE: the MCP token is bound to the demo-site
install, so the clean-site 89 cannot be confirmed via MCP — score the
browser reading as browser evidence, not MCP evidence. TWG multi-user reads
still do NOT work on the clean site (org permission) — multi-user demo
stays on the demo site.

## What changed since round 13 (78/100) — check each claim, then re-score

Round 13 deductions (22.0 pts) and their status now:

1. Stills / local renders / transcribed logs / simulations instead of live
   Jira screen capture (−3.5 Presentation) — MOSTLY CLOSED. v9 is PUBLIC
   since 6 Dec 18:47 WIB (live browser pixels, 4 chapters, 3 rival-gap
   segments) — judge v9 as the live video. Residual slice: Field 10 still
   points at v7 until the submit-time swap (target 18 Dec).
2. Concept crowding + exact name collision with 7+ same-named entries
   (−3.5 Innovation) — ACKNOWLEDGED, NOT FIXED. ≥4 confirmed public
   same-named entries; the name stays. Score it as it stands.
3. Deterministic math only, read-only MCP tools, zero agentic write-back
   (−2.5 Innovation) — CLOSED. Round 22 shipped the sixth tool
   `request-reviewer-approval`: it records a pending request, posts a
   Jira comment naming the reviewer/score/blockers, mirrors the record to
   an issue property, and NEVER approves anything by itself (the reviewer
   approves in the panel; approval expires on a new critical blocker or a
   score drop). This is the app's only write-back. What is STILL
   simulation-only: the after-cut 89 → 95 (live engine what-if, round 30
   evidence `docs/evidence/mcp-whatif-sbox1-cut-round30.json`) — no
   execute-the-cut action exists yet.
4. Unverified repo claims + docs PR in flight (−2.0 Tech) — CLOSED. Repo
   HEAD ca1f40b verified via GitHub API; deploy run 47542228372 success;
   tests 330/330 (local re-run 6 Dec ~22:00 WIB + CI 47634870594 on
   ca1f40b); fresh MCP round-32 evidence committed.
5. In-Jira UI obscured by frameless renders (−2.0 Design) — PARTIAL. Same
   as (1): v9 (PUBLIC) uses live browser pixels; v7 still carries the
   disclosed render for the dashboard still.
6. No judge-ready install link or clean-tenant walkthrough (−1.5 Impact) —
   MOSTLY CLOSED. The install link above is live (Sharing with anyone,
   Jira). Clean-tenant install proven 5 Dec + clean-site seed run
   47626250834 success 6 Dec (page created + linked, see above). Remaining
   slice: TWG unavailable on the clean site, and the clean site is on a
   Premium trial — Jira trial from 5 Dec (~4 Jan 2027), Confluence trial
   30 days from 6 Dec 15:07 WIB (~5 Jan 2027). Downgrade to Free before
   ~4 Jan 2027 (browser/admin task, Dec); Devpost test instructions still
   point at the demo site).
7. SEV-1 + stale-runbook not proven live (−1.5 Impact) — OPEN. The SEV-1
   scene in v9 is labelled SIMULATION/REPLAY of the 4 Dec live test; there
   is no continuous live-Jira recording of a SEV-1. Score on the evidence
   in the repo (`docs/evidence/fail-open-simulation-round12.json` and
   `docs/JUDGES.md` §9), not on a claim of live proof. The validator still
   has to be attached to the Done transition by a project admin (Field 7
   step 1c) — not done. NOTE: the v8 video description claims a live
   validator refusal — that claim is inconsistent with the 4 Dec SHIP-6
   finding (validator never called, zero log lines); do not credit it
   until the attach + live-refusal test is recorded.
8. Checklist-style 11-scene pacing + terminal-only MCP clip (−1.5
   Presentation) — PARTIAL. v9 (PUBLIC) is re-structured to 4 chapters;
   v7 keeps the older pacing. Judge v9 as-is.
9. TWG never demonstrated with real multi-user data (−1.0 Tech) — CLOSED.
   `docs/JUDGES.md` §9d (5 Dec 2026, 11:42 WIB): demo org
   691713d1-db3c-45ef-a139-4e1f1da336b3, team "ShipCheck Demo" (Hasan Asgap
   + Test User 1 + Test User 2 — Gmail +alias test accounts, honestly
   labelled as test accounts, not colleagues). Disposable epic SBOX-39
   scored 65 "At risk"; `people[]` = 3 entries, all `teamsOk: true`,
   `teamNames: ["ShipCheck Demo"]`; `reviewer: {enabled:true,
   source:"property"}`. Evidence committed:
   `docs/evidence/mcp-live-output-SBOX-39-9d.json` and
   `docs/evidence/mcp-request-live-9d.json`. SBOX-39/40/41 have since
   been deleted (disposable by design); baselines re-verified intact
   (round 31: SHIP-1 49, SBOX-1 89, SBOX-12 37).
10. MCP tools not proven via `rovo:mcp` + a real AI agent client (−1.0
    Tech) — PARTIAL. `rovo:mcp` is declared (see above) and the six tools
    were proven live post-deploy via a direct MCP client + recorded
    terminal session (fresh round-32 evidence, 6 Dec 21:42 WIB). A session through a
    named AI agent client (MCP Inspector / Claude Desktop / Cursor) is NOT
    yet on record — credit the direct-client proof, keep a deduction if
    you require the named-client session.
11. Incomplete "Who to ask" journey (−1.0 Design) — CLOSED. §9d:
    cross-verified — viewed as Test User 2 it shows Test User 1, viewed
    as Test User 1 it shows Test User 2; the viewer never appears in
    their own list. Approval request to a genuinely second person:
    status "requested", commentId 10038, `selfRequest: false`, mirror
    `{ok:true, via:"user"}`; GovTimeline + panel verified in browser
    11:31–11:42 WIB.
12. Feature sprawl, no single unified flow (−1.0 Design) — PARTIAL. v9
    (PUBLIC) re-structures the story into 4 chapters (problem → MCP →
    multi-user → gate/close); the app itself is unchanged in scope. Judge
    the current flow.

**Known open gaps (do not let the entry hide them — score them):**
- Field 10 still points at the v7 URL while the text names newer videos —
  swap to the v9 URL at submit time (target 18 Dec). v9 itself is PUBLIC.
- The Setup-card fix ("5 tools" → "6 tools", commit 867e42e) IS deployed
  in v8.2.0 — but the settings page has not been re-checked in a browser
  since the deploy.
- SEV-1 live proof + validator attach to the Done transition: not done
  (needs a project admin in the browser).
- Executable what-if (cut children to the next version + release, with
  confirm, then live re-score): not built — the 89 → 95 after-cut is a
  live-engine simulation only. Spec'd as the next build; no code exists.
- Clean-site Premium trial expiry: Jira ~4 Jan 2027, Confluence ~5 Jan
  2027 — downgrade to Free before ~4 Jan 2027 (browser/admin).
- Name collision (see (2)) — permanent.

**Deliver:** per-category scores /20 with deductions + points, total /100,
GO / NO-GO, win chances (category 1st %, MCP bonus %), and the top 5 fixes
ranked by points recoverable. Be specific: cite the file/line/evidence that
backs or breaks each claim.

## End of brief
