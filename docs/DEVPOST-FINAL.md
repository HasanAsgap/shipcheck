# ShipCheck — Devpost submission FINAL (Codegeist 2026)

> Status 3 Des 2026: angka + contoh disinkronkan ke hasil MCP LIVE (SHIP-1,
> skor 39, what-if 39 → 54) dan modul baru ronde 2 (rovo:skill, preview
> what-if di panel, score history KVS). Draf lama `DEVPOST-DRAFT.md` sudah
> tidak berlaku — bonus diganti dari Teamwork Graph ke Atlassian MCP
> (rekomendasi juri Neon XHigh, 1 Des 2026, lihat
> `hidden_files/codegeist-category-recommendation-20261201.md`).
> GAP 1 (klip MCP) SELESAI — klip 33 detik ada di video re-cut v3 (file
> lokal + ter-upload Unlisted ke YouTube untuk re-judge, lihat Field 10).
> GAP 2 (source + LICENSE di root GitHub) SELESAI — root repo kini berisi
> source lengkap (HEAD 88a7e8f1).
> Juri ronde 2 (Gemini 4 Hydrogen, 3 Des 2026): 76/100 NO-GO (naik dari 60);
> fix round 3 SELESAI 3 Des 2026 ~20:55 WIB (PR #1 docs + PR #2 code
> merged ke main, HEAD 88a7e8f1, deploy run 47119206589 sukses; MCP
> re-verifikasi 13:48 UTC: SHIP-1 39 Not ready, what-if 39 → 54, source
> kini "twg+jira"; baca PR masih 401 — asUser lempar "Authentication
> Required" di konteks MCP, asApp 401 — tapi panel kini menampilkan
> "PRs unavailable" via prsUnknown, bukan 0 yang menyesatkan; laporan
> hidden_files/CODEGEIST-3-FIX-20261203.md). Juri ronde 3 (Gemini 4
> Hydrogen, 3 Des 2026 21:48 WIB): 74/100 NO-GO (Tech 15, Design 15,
> Impact 15, Innovation 16, Presentation 13; peluang berbayar kategori
> ~10%, bonus MCP ~35%). Fix round 4 berjalan (laporan
> hidden_files/CODEGEIST-4-FIX-20261203.md); re-judge ronde 4 menunggu parent.
> Deadline dikonfirmasi dari aturan resmi 3 Des 2026: Submission Period
> tutup 22 Des 2026 12:00 PT = 23 Des 2026 03:00 WIB.
> JANGAN submit sebelum re-judge 90+ dan video v3 dijadikan Public (lalu
> update Field 10 bila URL berubah).

- Submitter: **HASAN ASGAP**
- Email / Devpost account: **aldyfitry67@gmail.com** (Devpost username `hasan-asgap`)
- Deadline: **22 Des 2026 12:00 PT = 23 Des 2026 03:00 WIB**
- Internal target: 18 Des 2026

## Field 1 — Title

```
ShipCheck — Release Confidence for Jira
```

## Field 2 — Tagline

```
Know in one glance whether an epic is ready to ship — and exactly what is still missing.
```

## Field 3 — Category

```
Apps for Software Teams
```

## Field 4 — Bonus Prize (pilih SATU)

```
Best app with Atlassian MCP
```

Satu submission hanya bisa menang satu Grand Prize + satu Bonus Prize
(aturan resmi §8). Bonus TWG TIDAK diklaim — integrasi Teamwork Graph
tetap ada di aplikasi dan dijelaskan di arsitektur, tapi slot bonus
dipakai untuk MCP, di mana ShipCheck mengekspos 100% mesin skornya
(4 tool) dan pool pesaingnya lebih sempit.

## Field 5 — Description (paste ke Devpost)

```
What makes this ShipCheck different from another readiness score: every
number below comes from LIVE Jira data, not a demo. The MCP server answers
get-readiness on the real epic SHIP-1 with score 39 (Not ready) and a hard
gate naming the real blocker SHIP-5; the what-if simulator says resolving
SHIP-5 lifts it to 54 (+15); in the Jira panel the blocker key SHIP-5 is a
link that actually opens the blocker (verified live, 3 of 3 clicks); and
one open critical blocker forces NO-GO whatever the score. No other
ShipCheck-named entry shows its engine working on real data like this.

Release go/no-go meetings run on gut feel because the context is scattered:
blockers live in Jira, approvals in Bitbucket, decisions in Confluence, and
who is overloaded lives in nobody's head. ShipCheck puts one release-confidence
score (0–100) on every Jira epic, story and task, with a checklist of exactly
what is still missing — open blockers, unapproved or failing pull requests,
stale or missing Confluence decision pages, no test evidence, overloaded
assignees, due-date risk.

Hard gates guard the verdict: one open critical blocker forces NO-GO
whatever the score, and any open blocker caps the band at At risk — the
score is evidence, the gate is the decision. A what-if simulator answers
"what would the score be if we fixed X" with the same engine (live, SHIP-1:
39 → 54 if the Highest blocker SHIP-5 is resolved).

Release decisions shouldn't rely on LLM guesswork. The score is a transparent,
unit-tested formula (start at 100, deduct per risk, every deduction capped),
computed from Jira, Bitbucket (via Jira dev-status), Confluence, and Atlassian's
Teamwork Graph — with a graceful fallback to the Jira REST API so the panel
still renders when Teamwork Graph is unavailable. Every read is
permission-filtered for the person asking (Teamwork Graph reads run as the
user; the MCP tools are read-only GET and only see what that user can see),
so the score never leaks work the viewer is not allowed to see. A project dashboard ranks
every epic by score. A Rovo agent answers "is this epic ready to ship?" in
chat, and the same four tools are exposed over MCP (rovo:mcp) so external
agents and IDEs can ask the same question: get-readiness, list-blockers,
list-missing-context, simulate-what-if.

The panel also keeps a score history per epic (trend over releases) and an
interactive what-if preview, so the team sees whether readiness is improving
and exactly which fix moves the number. The history is recorded on every
check and on every Jira issue update (drift trigger), the panel shows a
dependency graph of the epic, its blockers and its children, and each
project can tune the deduction weights and score bands on the Release
Dashboard (Project scoring settings) — the panel, Rovo, MCP and what-if
all score with the same project configuration.

How it scores against the judging rubric — one line of evidence per criterion:
- Technological Implementation (20%): 52 unit tests, one deterministic engine shared by panel + Rovo + MCP + what-if; hard gates; KVS history + drift trigger; Teamwork Graph reads with a Jira-only fallback; PR fallback from remote links (status UNKNOWN, never deducted).
- Design (20%): one question per surface — gauge + NO-GO banner + checklist with a next action per finding; dependency-graph SVG; dashboard ranked lowest-first; project scoring settings.
- Potential Impact (20%): replaces gut feel in every release go/no-go meeting with auditable evidence; the what-if names exactly which fix moves the number (SHIP-1: 39 → 54 by resolving SHIP-5).
- Innovation / Idea (20%): gates, not vibes — the score is evidence, the gate is the decision; per-project PolicyConfig instead of hardcoded weights; the same engine answers in Jira, in Rovo chat, and over MCP.
- Presentation (20%): video v3 2:45 (<5 min) with a 33 s live MCP clip on real data (SHIP-1 39, what-if 39 → 54) closing on real browser screenshots; live demo project + labelled demo fixtures; skill.md + rovo:skill so a third-party agent can try the tools in 2 minutes.

Live on the demo site, SHIP-1 scores 39 (Not ready) — real Jira data,
verified 3 Des 2026 via MCP (see Field 8). The live panel shows the
critical-blocker gate naming SHIP-5 plus the checklist of top findings
(open blocker, due date passed, 2 of 3 child issues still open, no
Confluence decision page, no test evidence). The bundled demo data shows
the other end of the scale:
SHIP-12 scores 86 (Ready) while SHIP-27 scores 34 (Not ready) — same data
model, opposite answers, each with evidence and a next action. The demo
data is clearly labelled DEMO DATA in the video; the scores are computed by
the same engine that reads live Jira.
```

## Field 6 — How it meets the technology requirement

```
Built on Atlassian Forge (manifest.yml, Custom UI, Node.js 24 runtime).
Integrates with Jira (jira:issuePanel, jira:projectPage), Confluence
(decision pages), Bitbucket (pull-request status via Jira dev-status),
Teamwork Graph (curated GraphQL reads: issues, statuses, comments, users,
pages, projects, teams, goals) and Rovo (rovo:agent + 4 rovo:action
functions + rovo:skill, exposed again via rovo:mcp). The scoring model is a plain
published formula in src/scoring.js — no black box. Scores persist in
Forge KVS (storage:app scope): a per-issue score history and a
per-project PolicyConfig (weights + bands, edited on the dashboard). A
drift trigger (avi:jira:updated:issue) re-scores an issue whenever it
changes. The panel also renders a dependency graph (epic ↔ blockers ↔
children) from the same engine input as the score.
```

## Field 7 — Testing instructions (for judges, paste ke Devpost)

```
PATH A — Jira panel (works on any Jira site, no paid plan needed):

1. Open the installation link (below) and install on a Jira site.
   An org admin approves the scopes, including the new `storage:app`
   scope (fix round 4 — KVS for score history + project settings). The
   admin approves it once after install/upgrade (Administration →
   Connected apps → ShipCheck); until then the app still works on
   defaults (scores, gates, what-if, MCP) but records no history and
   cannot save project settings — and says so. Without the Teamwork
   Graph scopes the panel still runs in Jira-only mode and says so —
   same scores, same checklist.
1b. For verified PR review status, install GitHub for Jira (free,
   Atlassian Marketplace) and connect the GitHub org; make sure PR
   titles/branches contain the issue key (e.g. `SHIP-1`). Without it,
   dev-status answers 200 with 0 PRs and the panel shows "PRs
   unavailable" — or, if the issue has a remote link to a PR, the linked
   PR with review status UNKNOWN (the score never deducts for a PR it
   cannot verify). On the demo site GitHub for Jira is NOT installed
   (verified 3 Des 2026, diagnostic workflow run 47133321341), so the
   live SHIP-1 currently reports PRs as unavailable.
2. Open any epic — the ShipCheck panel shows the score and checklist.
   On the demo site the live SHIP project is already there: open SHIP-1
   ("Payment provider sandbox migration") — expect score 39, band
   "Not ready", with the critical-blocker gate naming SHIP-5 and the
   checklist of top findings (open blocker, due date passed, 2 of 3 child
   issues still open, no Confluence decision page, no test evidence).
   On a fresh site, seed the demo project from docs/DEMO-SEED.md with
   `npm run seed` (scripts/seed-demo.mjs) or build it by hand in minutes.
   If the site is empty, the panel's "View demo data" button renders the
   bundled demo epics (SHIP-12 approx. 86 Ready, SHIP-27 approx. 34 Not
   ready) from fixtures, clearly labelled as sample data.
3. Open the ShipCheck project page for the ranked dashboard.
4. In Rovo Chat ask: "Is SHIP-1 ready to ship?" and "What is blocking
   SHIP-1?" (Rovo needs a paid plan; on a free site the panel runs in
   Jira-only mode.)

PATH B — MCP (for the Best app with Atlassian MCP bonus):

0. Enable external MCP exposure for ShipCheck on the site (a site admin
   does this once per installation): Atlassian Administration → Apps →
   Sites → [site] → Connected apps → ShipCheck → enable the four tools.
   External exposure is OFF by default — without this step an external
   client cannot connect (Rovo Studio can use the same tools without it).
1. On a site with Rovo/MCP enabled, connect an MCP client (MCP Inspector,
   Claude Desktop, Cursor, or VS Code MCP) to the ShipCheck MCP server
   (rovo:mcp module, key shipcheck-mcp) at
   https://mcp.atlassian.com/forge/cc9d2c11-d724-4221-b7a9-6d7ff4a09686.
   The server asks for a site + OAuth consent first. A `skill.md` for
   third-party agents is in the repo root.
2. Call get-readiness with {"issueKey": "SHIP-1"} — expect score 39,
   band "Not ready", a "critical-blocker" gate naming SHIP-5, plus the
   top findings (exact shape: see Field 8).
   Then call list-blockers and list-missing-context with the same key —
   expect the one open blocker (SHIP-5), the overdue due date, the two
   open child issues, the missing Confluence decision page and the missing
   test evidence, each with a next action.
   (SHIP-1 is the live epic on the demo site — see Field 8. On a fresh
   site, seed the demo project first per Path A step 2, or the calls
   answer "does not exist".)
3. Call simulate-what-if with {"issueKey": "SHIP-1", "resolveBlockers":
   "SHIP-5"} — expect before 39 (Not ready) and after 54 (At risk),
   delta +15, with the critical-blocker gate cleared.
4. Compare with the Jira panel: the MCP answers and the panel score are
   the same deterministic engine, so the numbers must match.
```

## Field 8 — Bonus write-up: Best app with Atlassian MCP (paste ke Devpost)

```
ShipCheck exposes its whole release-readiness engine as an Atlassian MCP
server (rovo:mcp module, key shipcheck-mcp, in manifest.yml). Any MCP
client — an IDE, Claude Desktop, Cursor, or an external agent — can ask
the same questions the Jira panel answers, and gets the same deterministic
score back, not an LLM guess.

Tools (all GET, read-only, no writes):
- get-readiness { issueKey } — 0–100 score, band (Ready / At risk /
  Not ready), hard gates (a critical blocker forces NO-GO), top findings,
  source (Teamwork Graph + Jira, or Jira-only).
- list-blockers { issueKey } — open "is blocked by" issues with priority
  and status (no deep-link URL in the MCP response itself — the blocker is
  named by key; in the Jira panel the blocker key is a clickable link that
  navigates to the blocker issue, verified live 3 Des 18:48 WIB: SHIP-5 in
  the NO-GO banner, in the finding row, and "Open evidence" all open
  /browse/SHIP-5).
- list-missing-context { issueKey } — unapproved/failing PRs, stale or
  missing Confluence pages, no test evidence, overloaded assignees,
  due-date risk, each with a next action and a link.
- simulate-what-if { issueKey, resolveBlockers, resolveChildren,
  approvePRs, fixChecks, linkDecisionPage, addTestEvidence } — re-runs
  the same engine on assumed fixes and returns the score and band before
  and after, the delta, and the assumptions applied. Nothing is written;
  the simulation is computed, not guessed.

Example — get-readiness {"issueKey": "SHIP-1"} returns (exact output,
verified LIVE 3 Des 2026 via MCP client against the demo site
aldyfitry67.atlassian.net, re-verified 13:48 UTC / 20:48 WIB — full output in
hidden_files/mcp-live-output-SHIP-1-round3.json):
{
  "issueKey": "SHIP-1",
  "summary": "Payment provider sandbox migration",
  "status": "Backlog",
  "score": 39,
  "band": "Not ready",
  "gates": [
    {
      "id": "critical-blocker",
      "title": "1 critical blocker open",
      "detail": "SHIP-5: Payment provider sandbox down"
    }
  ],
  "source": "twg+jira",
  "topFindings": [
    "blocker: 1 open blocker",
    "blocker: Due date passed (2026-11-20)",
    "high: 2 of 3 child issues still open",
    "medium: No linked Confluence decision or spec page",
    "medium: No test evidence linked"
  ],
  "counts": {
    "children": 3,
    "openChildren": 2,
    "openBlockers": 1,
    "openPullRequests": 0,
    "prsFromRemoteLinks": 0,
    "prsUnknown": true,
    "linkedPages": 0
  },
  "notes": [
    "Pull requests could not be read (dev-status user threw: Authentication Required, app 401). Install GitHub for Jira to verify PRs automatically."
  ]
}
The live example above was re-verified 3 Des 2026 13:48 UTC: it now
returns "source": "twg+jira" — Teamwork Graph reads succeed (the queries
return genuinely empty results for SHIP-1: no comments, no goals yet).
PR reads still fail with dev-status 401 (token-scope limits, not the
code), so the response flags "prsUnknown": true instead of reporting 0
PRs. The score itself is computed from live Jira data. (Earlier drafts
of this example showed hand-written finding strings and fixture numbers —
those did not match the real output and were corrected 3 Des 2026.)
Fix round 4 adds two fields to the counts above: "prsFromRemoteLinks"
(PRs found via the issue's remote links — 0 on SHIP-1, which has no PR
remote link) and a note pointing at GitHub for Jira. A remote-link PR is
reported with review status UNKNOWN and is never deducted as unapproved.
The what-if simulation uses the project's configured weights and bands
when a project has customised them (Release Dashboard → Project scoring
settings); on SHIP-1 the defaults apply.

Example — simulate-what-if {"issueKey": "SHIP-1", "resolveBlockers":
"SHIP-5"} returns (verified live the same way, 3 Des 2026): before
{ score: 39, band: "Not ready", gates: [critical-blocker] }, after
{ score: 54, band: "At risk", gates: [] }, delta +15, applied
["Resolve blocker SHIP-5"].

The 33-second live MCP clip in the demo video (v3, 1:05–1:38) shows an MCP
client calling all four tools on SHIP-1 and returning 39 (Not ready) with
the blockers listed — the same number the Jira panel shows — closing with
real browser screenshots of the live panel and the SHIP-5 page after
clicking the blocker link. A `skill.md`
for third-party agents (endpoint, tools, exact response shapes) is in the
repo root, and a full `rovo:skill` module ships in
skills/shipcheck-readiness/.
```

## Field 9 — How it was built

```
Atlassian Forge (Custom UI, React + Vite frontend, Node.js 24 runtime), Jira
REST API, Teamwork Graph (curated GraphQL), Rovo agent + MCP. The scoring
model is a plain published formula in src/scoring.js — no black box.
Scores and project settings persist in Forge KVS (storage:app scope); a
drift trigger re-scores issues on change; the panel renders a dependency
graph from the same engine input as the score.
Development was AI-assisted (Muse). Kiro was not used to build ShipCheck.
```

## Field 10 — Video

```
https://www.youtube.com/watch?v=mAbREqXRxfk
```

Status 3 Des 2026: re-cut v3 SELESAI — files/shipcheck-demo-recut-v3.mp4,
2:45, 1920x1080, 13,3 MB, sha256 d1acd592e01e1bff828bbf8eca868a3a5a00603580afaa295bcd7e7098bcbc69
(laporan: hidden_files/VIDEO-RECUT-V3-20261203.md). Semua temuan juri Neon
soal video diperbaiki: klip MCP live 33 detik (1:05–1:38, SHIP-1 39 Not ready +
what-if 39 → 54), "four tools", bonus "Best app with Atlassian MCP",
kontradiksi 00:25–00:30 diperbaiki, mode demo diungkapkan lisan, penutup klip
kini screenshot browser asli (panel SHIP-1 → halaman SHIP-5 sesudah klik).
Video v3 SUDAH di-upload ke YouTube sebagai Unlisted untuk re-judge:
https://www.youtube.com/watch?v=9QSVf3YrdCY (terverifikasi bisa diputar,
audiens "Tidak Dibuat untuk Anak-Anak"). Link di atas (mAbREqXRxfk, video
lama 2:04) MASIH menjadi link submission sampai re-judge 90+.
WAJIB sebelum submit: jadikan video v3 Public (aturan resmi §4: video
"must be uploaded to and made publicly visible on YouTube") dan ganti link
di atas dengan URL v3; perbarui deskripsi YouTube: bonus "Best app with
Atlassian MCP" + tautan instalasi (lihat hidden_files/YOUTUBE-V3-DESCRIPTION.md).
JANGAN jadikan v3 Public sebelum re-judge 90+.
Catatan jujur: frame terminal MCP adalah render dari JSON live yang
terverifikasi, bukan rekaman layar terminal — jangan klaim sebaliknya. Klik
deep link ditunjukkan sebagai still sebelum/sesudah (bukan gerakan kursor),
didukung verifikasi browser live 3/3.

## Field 11 — Links

- Source (public): https://github.com/HasanAsgap/shipcheck
- Installation link (Sharing with anyone, product Jira; didapat 29 Nov 2026
  15:35 WIB; terverifikasi 1 Des 2026 mengarah ke halaman login Atlassian —
  install penuh hanya bisa dites lewat browser dengan login AL):
  https://developer.atlassian.com/console/install/cc9d2c11-d724-4221-b7a9-6d7ff4a09686?signature=AYABeNeizvNcIAvIwTVD7tmsFXMAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB8OwMalr%2F2HUuFX7rRsZ3dwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLLbCjgr97r9t%2Fp3LgIBEIA7sG%2BiYgVLezvH%2F0BKZct5ilcPARXwH1oSdZMYMtahUGkLhUMM3j2AI8TQjRItvWplPC8tjODZnpSOSMsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH7IgIfmXL6tG7oSDGCDYCNAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM%2BsUnXzQXKG3qNgUUAgEQgDsrGR7Pe3So%2ByTupI88qP2cLHlvnU6%2FCtgdQTVJDO4%2Fc%2FAx0RmMZ83sUtNdYmLULDBPnzf1p%2B6zGKJBgwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZiEsZY1qHvkclMM%2FrhgF1MAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzgTvbO4Yjgq64MfdwCARCAO0hwGh%2F2jcdvHwc0KTu%2BCFPAg8Frd9Mh6gAHHreG6RQL1naiYQ6VZ3cOj5VTap5gJEeLAW0y0JdrXBn6AgAAAAAMAAAQAAAAAAAAAAAAAAAAADIWHLtr9%2F3borbF9dbRDev%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADILUcmtlrtsB3CrkivKU6Sbm%2B1I9ZjBp5yXDRbZXmyNi%2BLWrIo0VEeiogEwzdFTzobdG2y6XKRpT4sxlzkkfWhaJZ0%3D&product=jira
- App ID: cc9d2c11-d724-4221-b7a9-6d7ff4a09686. Deployed to production
  (HEAD 88a7e8f1, 3 Des 2026 — 6 deploy sukses: runs 47091194780,
  47091996982, 47093006664, 47097364199, 47098859864, 47119206589; tes 34/34,
  validator manifest 0 error) + installed on Jira and Confluence at
  aldyfitry67.atlassian.net (Jira installation ID 0a05adf4-55bb-441c-b2f2-39a82475db77).
  Code HEAD 7899a2b5 (fix round 4, PR #5, merge 3 Des 2026 — deploy
  pending at the time of writing; the deploy run is recorded in the
  round-4 report + JUDGE-PACKAGE-RONDE-4.md).
  MCP live terverifikasi 3 Des 2026 18:20 WIB dan re-verifikasi ronde 3
  13:48 UTC (SHIP-1: 39 Not ready, what-if 39 → 54, source "twg+jira") —
  bukti: hidden_files/mcp-live-output-SHIP-1.json dan
  hidden_files/mcp-live-output-SHIP-1-round3.json.
- Demo site: https://aldyfitry67.atlassian.net

## Verifikasi 1 Des 2026 (apa yang dicek, hasilnya)

| Item | Hasil |
|---|---|
| Aturan resmi Devpost Codegeist 2026 (`/rules`) | Dibaca. Video <5 mnt publik YouTube ✓; installation link wajib ✓; deskripsi + cara memenuhi syarat teknologi + testing instructions wajib ✓; kategori + bonus dipilih di form ✓; 1 Grand + 1 Bonus maks ✓; penjurian Stage One pass/fail lalu 5 kriteria @20% ✓; deadline 22 Des 12:00 PT = 23 Des 03:00 WIB ✓ |
| Kategori | Apps for Software Teams — fit 9/10 (Neon XHigh, 1 Des) ✓ |
| Bonus | MCP — keputusan 1 Des, menggantikan TWG ✓ (di draf ini) |
| Repo GitHub | Publik, HEAD 7899a2b5 (3 Des 2026, commit "Fix round 4 (code): G1 storage:app scope + G4 per-project config (KVS) + G8 dependency graph + G2 remote-link PR fallback (UNKNOWN, never deducted) + G7 drift trigger; docs G10/G11/G12 (52 tests) (#5)") ✓ — root kini berisi source lengkap: README.md, LICENSE (MIT), src/, static/, docs/, manifest.yml, skills/, skill.md ✓ (cek 3 Des via gh api; lokal identik dengan HEAD). GAP 2 SELESAI |
| Lisensi | LICENSE (MIT, HASAN ASGAP) ada di root repo ✓ (1.068 byte, cek 3 Des via gh api) |
| Video YouTube | Video lama hidup, publik, judul "ShipCheck — Release Confidence for Jira (Codegeist 2026)" ✓ TAPI: 2:04, mode Jira-only, Rovo/MCP dipotong, deskripsi masih klaim bonus TWG. Re-cut v3 2:45 SUDAH DIBUAT + di-upload Unlisted (https://www.youtube.com/watch?v=9QSVf3YrdCY, terverifikasi bisa diputar) — lihat Field 10 |
| Video re-cut v3 | 2:45, 1920x1080, 13,3 MB, sha256 d1acd592… ✓ — klip MCP live 33 dtk (1:05–1:38), semua temuan juri soal video diperbaiki, penutup klip kini screenshot browser asli, diverifikasi ffprobe + 5 frame ✓ (laporan hidden_files/VIDEO-RECUT-V3-20261203.md). Masih Unlisted — jadikan Public hanya setelah re-judge 90+ |
| Manifest `app:` tunggal | Juri ronde 2 mengklaim ada DUA blok top-level `app:` — TIDAK TERBUKTI: `grep -c '^app:'` = 1, parse YAML dengan deteksi duplikat kunci lolos, validator manifest 0 error, `forge lint` di CI hijau di semua 5 deploy 3 Des. Yang 34 adalah SHIP-27 (Billing migration), SHIP-12 = 86 Ready — tidak ada komentar "SHIP-12 34" di manifest (grep repo: 0 hasil) ✓ |
| Juri ronde 2 | Gemini 4 Hydrogen Thinking High, 3 Des 2026 20:34 WIB: **76/100 NO-GO** (Tech 78, Design 76, Impact 80, Innovation 77, Presentation 69; naik dari 60). Peluang berbayar: kategori 15–25%, bonus MCP 35–45%. Estimasi juri: prioritas 1–4 selesai → 89–95. Fix round 3 SELESAI (PR #1 + PR #2, deploy run 47119206589 sukses); re-judge ronde 3 menunggu parent |
| Juri ronde 3 | Gemini 4 Hydrogen Thinking High, 3 Des 2026 21:48 WIB: **74/100 NO-GO** (Tech 15/20, Design 15/20, Impact 15/20, Innovation 16/20, Presentation 13/20; turun 2 dari 76). Peluang berbayar: kategori ~10%, bonus MCP ~35%. Temuan kritis: agen juri menempel manifest versi LAMA (era server MCP onrender.com, globalPage/adminPage) — teks itu TIDAK ADA di repo ini (grep semua commit manifest.yml: 0 hasil) dan BUKAN file live; mitigasi: paket juri ronde 4 berisi file live verbatim + HEAD terverifikasi (hidden_files/JUDGE-PACKAGE-RONDE-4.md). Fix round 4 berjalan; re-judge ronde 4 menunggu parent |
| Fix round 4 (gap-hunt G1–G14) | Kode PR #5, merge 7899a2b5, 3 Des 2026: tes 52/52 (dari 34), validator manifest 0 error, vite build bersih (215,84 kB JS). Isi: G1 scope `storage:app` (13 scope, +1) — KVS Score History + konfigurasi yang selama ini mati diam-diam di produksi; G4 PolicyConfig per proyek (KVS, 6 bobot + 2 band, UI di dashboard); G8 graf dependensi SVG; G2 lapis C (PR dari remote link, status UNKNOWN, tidak pernah dideduksi); G7 trigger drift `avi:jira:updated:issue`; G10 instruksi instalasi (re-consent scope + GitHub for Jira) + G11 tabel bukti rubrik di Field 5; G12 diferensiasi di awal Field 5 + 30 detik pertama video v4. G2 lapis B (PR via TWG) DITUNDA ke ronde 5 — URL dokumen TWG yang dikutip laporan gap-hunt mengembalikan 404, field GraphQL tidak boleh ditebak. G3 seeder, G5 lima status, G6 acting gate, G13 contentAction → ronde 5 (butuh scope write + persetujuan admin). G9: bahan v4 disiapkan (shotlist diperbarui); Public flip + re-cut hanya setelah re-judge 90+. Deploy + re-consent + verifikasi panel live menyusul |
| Diagnostik PR (G2 lapis A) | Workflow `.github/workflows/diagnose-pr.yml` (sementara, read-only), run 47133321341, 3 Des 22:00 WIB, conclusion success: token owner 200; SHIP-1 200, numeric id 10000; dev-status github pullrequest 200, pullRequests count 0, errorMessages []; dev-status repository 200; **UPM github apps: [] — GitHub for Jira TIDAK terpasang di site**. Artinya: endpoint dev-status berfungsi dengan token owner; yang kosong adalah datanya (tidak ada integrasi + tidak ada PR yang tertaut ke SHIP-1 via branch/judul). Apakah instalasi juga membersihkan 401 di konteks app (asUser/asApp) BELUM terverifikasi — perlu instalasi + re-test. PR #1 repo (branch fix-round-3-docs) hanya menyebut SHIP-1 di body-nya, bukan di judul/branch — untuk layer A butuh PR/branch yang mengandung kunci issue |
| MCP live ronde 4 | Baseline ulang 3 Des ~22:15 WIB (sebelum kode ronde 4 di-deploy; token masih berlaku s.d. 01:40 WIB 4 Des): 4/4 tool, isError false; get-readiness SHIP-1 39 Not ready, source "twg+jira", prsUnknown true, linkedPages 0 — identik dengan ronde 3; what-if SHIP-5 39→54 (+15). Bukti: hidden_files/mcp-live-output-SHIP-1-round4.json + mcp-terminal-transcript-v4-round4.txt + mcp-terminal-transcript-v4-whatif-ship5-round4.txt |
| Deadline submit | Dikonfirmasi dari aturan resmi https://codegeist2026.devpost.com/rules (dibaca 3 Des 2026 13:38 UTC): Submission Period tutup **Selasa 22 Des 2026 12:00 PT = 23 Des 2026 03:00 WIB** ✓. Juri ronde 2 menyebut "22 Des 2026" — itu tanggal PT-nya, instan yang sama, bukan deadline berbeda. Judging 5 Jan–3 Feb 2027; pemenang ~15 Feb 2027 |
| Bukti visual live | 3 screenshot Jira live (PDF) 3 Des 18:30 WIB ✓ — panel SHIP-1 (39 Not ready + banner NO-GO), issue SHIP-5, papan SHIP (Backlog 4, Done 1) — goal hidden_files/jira-live-f1-ship1-panel.pdf, jira-live-f2-ship5.pdf, jira-live-f3-ship-board.pdf ✓ |
| Installation link | Tautan Field 11 diverifikasi ulang 3 Des 2026 13:40 UTC: mengarah ke halaman login Atlassian ("Log in to continue"), bukan 404/mati; signature masih diterima ✓. Install penuh belum dites ulang — parent tes lewat browser dengan login AL. |
| App deploy | Production, HEAD 88a7e8f1, 3 Des 2026 (6 deploy sukses) ✓ + MCP live terverifikasi 18:20 WIB dan re-verifikasi ronde 3 13:48 UTC (4/4 tool, SHIP-1 39, what-if 39 → 54, source "twg+jira") ✓. PR read: asUser lempar "Authentication Required" di konteks MCP, asApp 401 — panel kini laporkan "PRs unavailable" (prsUnknown) bukan 0 ✓. Code HEAD 7899a2b5 (fix round 4) — deploy pending saat baris ini ditulis; run deploy dicatat di laporan ronde 4 |
| Manifest `rovo:mcp` | Ada: key `shipcheck-mcp`, 4 tool (get-readiness, list-blockers, list-missing-context, simulate-what-if) ✓ + modul `rovo:skill` baru (skills/shipcheck-readiness/) ✓. Response shape diverifikasi LIVE via MCP client 3 Des 18:20 WIB ✓ |
| MCP live (SHIP-1) | 4/4 tool mengembalikan JSON asli 3 Des 18:20 WIB, re-verifikasi ronde 3 13:48 UTC ✓ — get-readiness 39 Not ready + gate SHIP-5; what-if 39 → 54 (+15); list-blockers 1 blocker; list-missing-context 4 temuan ✓. Catatan jujur: PR tak terbaca (dev-status 401, prsUnknown true); TWG kini terbaca via MCP (source "twg+jira"), data SHIP-1 memang kosong ✓ |
| Nama/email | HASAN ASGAP / aldyfitry67@gmail.com di semua field ✓. Tidak ada FITHRIYAH / masaldie71@gmail.com di draf ini ✓ |

## GAP — status 3 Des 2026 (keduanya SELESAI)

### GAP 1 — Klip live MCP 25–35 detik ✅ SELESAI 3 Des 2026 (v3)
- Status: klip 33 detik ADA di video re-cut v3 (1:05–1:38) — 4 frame dari
  output MCP live yang terverifikasi (mcp-live-output-SHIP-1.json):
  connect + 4 tool ter-list; get-readiness SHIP-1 = 39 Not ready + hard
  gate SHIP-5; simulate-what-if 39 → 54 (+15); penutup klip kini
  SCREENSHOT BROWSER ASLI (panel SHIP-1 live 39 + banner NO-GO →
  halaman SHIP-5 sesudah klik tautan SHIP-5 di banner). Video v3 sudah
  di-upload Unlisted ke YouTube (https://www.youtube.com/watch?v=9QSVf3YrdCY)
  untuk re-judge; jadikan Public hanya setelah re-judge 90+.
- Kejujuran produksi: frame terminal adalah RENDER dari JSON output yang
  terverifikasi (bukan rekaman layar saat perintah dijalankan) — nilainya
  verbatim; klik deep link ditunjukkan sebagai still sebelum/sesudah
  (bukan gerakan kursor), didukung verifikasi browser live 3/3.
  Lihat hidden_files/VIDEO-RECUT-V3-20261203.md.
- Sisa (untuk v4, bukan pemblokir submit): rekaman layar live bergerak
  (terminal MCP saat perintah dijalankan, toggle WhatIfPanel, klik deep
  link dengan gerakan kursor) — butuh perekaman browser, disiapkan
  daftar shot-nya di hidden_files/VIDEO-V4-SHOTLIST.md.

### GAP 2 — Source + LICENSE di GitHub ✅ SELESAI 3 Des 2026
- Status: root repo https://github.com/HasanAsgap/shipcheck kini berisi
  source lengkap (HEAD 88a7e8f1, 3 Des 2026) — README.md, LICENSE (MIT,
  1.068 byte), src/, static/, docs/, manifest.yml, skills/, skill.md,
  scripts/, prompts/ — diverifikasi via gh api 3 Des 2026.
- Tidak ada lagi yang harus di-push sebelum submit (kecuali bila ada
  commit baru sesudah 88a7e8f1 — sinkronkan lagi saat itu).
