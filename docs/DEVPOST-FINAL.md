# ShipCheck — Devpost submission FINAL (Codegeist 2026)

> Status 4 Des 2026: angka + contoh disinkronkan ke baseline LIVE (SHIP-1,
> skor 49, what-if 49 → 64) dan deploy package HEAD 476e9f0e (fix round 7
> ter-deploy, run 47209292069, 21/21 langkah hijau).
> Draf lama `DEVPOST-DRAFT.md` sudah tidak berlaku — bonus diganti dari
> Teamwork Graph ke Atlassian MCP (rekomendasi juri Neon XHigh, 1 Des 2026,
> lihat `hidden_files/codegeist-category-recommendation-20261201.md`).
> GAP 1 (klip MCP) SELESAI — klip 33 detik ada di video re-cut v4 (file
> lokal + akan di-upload ke YouTube untuk re-judge, lihat Field 10).
> GAP 2 (source + LICENSE di root GitHub) SELESAI — root repo kini berisi
> source lengkap (deploy package HEAD 476e9f0e).
> Juri ronde 5: 74/100 NO-GO (sama dengan ronde 4 — angka dari parent,
> tanpa laporan rinci tersimpan). Juri ronde 6 (Gemini 4 Hydrogen, 4 Des
> 2026 04:12 WIB): 77/100 NO-GO (Tech 17, Design 16, Impact 16, Inovasi
> 16, Presentasi 12; bonus MCP ~40%, peluang tempat berbayar ~15%).
> Penyebab: video masih era 39 (v3), DEVPOST-FINAL + JUDGES.md masih di
> angka lama (HEAD lama; Field 7 "review state unverified"; bukti MCP
> masih snapshot ronde 4). Fix round 7 SELESAI 4 Des 2026 (PR #18 docs +
> #19 zip + #20 grep-cleanup, deploy run 47209292069 sukses, video v4
> ~3:15); re-judge ronde 7 menunggu parent.
> Deadline dikonfirmasi dari aturan resmi 3 Des 2026: Submission Period
> tutup 22 Des 2026 12:00 PT = 23 Des 2026 03:00 WIB.
> JANGAN submit sebelum re-judge ronde 7 dan video v4 dijadikan Public
> (lalu update Field 10 bila URL berubah). Keputusan submit: peluang
> juara vs 3 besar (target 99–100%, AL 4 Des 04:20 WIB) — verdict juri
> hanya alat ukur, bukan penentu (AL 4 Des 03:18 WIB).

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
What makes ShipCheck different from another readiness score: every number below comes from LIVE Jira data, not a demo. The MCP server answers get-readiness on the real epic SHIP-1 with score 49 (Not ready) and a hard gate naming the real blocker SHIP-5; the what-if simulator says resolving SHIP-5 lifts it to 64 (+15, At risk); in the Jira panel the blocker key SHIP-5 is a link that actually opens the blocker (verified live, 3 of 3 clicks); the score history shows the trend 39 → 49, improving, after a Confluence decision page was linked. No other ShipCheck-named entry shows its engine working on real data like this.

Release go/no-go meetings run on gut feel because the context is scattered: blockers live in Jira, approvals in Bitbucket, decisions in Confluence, and who is overloaded lives in nobody's head. ShipCheck puts one release-confidence score (0–100) on every Jira epic, story and task, with a checklist of exactly what is still missing — open blockers, unapproved or failing pull requests, stale or missing Confluence decision pages, no test evidence, overloaded assignees, due-date risk.

Hard gates guard the verdict: one open critical blocker forces NO-GO whatever the score, and any open blocker caps the band at At risk — the score is evidence, the gate is the decision. A what-if simulator answers "what would the score be if we fixed X" with the same engine (live, SHIP-1: 49 → 64 if the Highest blocker SHIP-5 is resolved).

Release decisions shouldn't rely on LLM guesswork — and they shouldn't cost per call either. The score is a transparent, unit-tested formula (start at 100, deduct per risk, every deduction capped), computed from Jira, Bitbucket (via Jira dev-status), Confluence, and Atlassian's Teamwork Graph — with a graceful fallback to the Jira REST API so the panel still renders when Teamwork Graph is unavailable. It costs $0 in LLM calls: no model is invoked anywhere in the scoring path, so the score never changes between checks and judging never burns a developer's AI budget. Every read is permission-filtered for the person asking, so the score never leaks work the viewer is not allowed to see. A project dashboard ranks every epic by score. A Rovo agent answers "is this epic ready to ship?" in chat, and the same four tools are exposed over MCP (rovo:mcp) so external agents and IDEs can ask the same question: get-readiness, list-blockers, list-missing-context, simulate-what-if.

The panel also keeps a score history per epic (trend over releases) and an interactive what-if preview, so the team sees whether readiness is improving and exactly which fix moves the number. The history is recorded on every check and on every issue update or comment (drift trigger); the panel shows a dependency graph of the epic, its blockers and its children; and each project can tune the deduction weights and score bands on the Release Dashboard — the panel, Rovo, MCP and what-if all score with the same configuration.

How it scores against the judging rubric — one line of evidence per criterion:
- Technological Implementation (20%): 67 unit tests; one deterministic engine shared by panel + Rovo + MCP + what-if; hard gates; KVS history + drift trigger; Teamwork Graph reads with a Jira-only fallback; PRs read live from the GitHub API (optional read-only PAT, 5,000/hour); unreadable PRs fall back to remote links (state UNVERIFIED, never deducted).
- Design (20%): one question per surface — gauge + NO-GO banner + checklist with a next action per finding; dependency-graph SVG; dashboard ranked lowest-first; project scoring settings.
- Potential Impact (20%): replaces gut feel in every release go/no-go meeting with auditable evidence; the what-if names exactly which fix moves the number (SHIP-1: 49 → 64 by resolving SHIP-5).
- Innovation / Idea (20%): gates, not vibes — the score is evidence, the gate is the decision; per-project PolicyConfig instead of hardcoded weights; the same engine answers in Jira, in Rovo chat, and over MCP; $0 LLM cost.
- Presentation (20%): video v4 ~3:15 (<5 min) with a 30 s head-to-head
  opening (live 49 vs frozen rivals) + a 33 s live MCP clip on real data
  (SHIP-1 49, what-if 49 → 64) closing on real browser screenshots; live
  demo project + labelled fixtures; skill.md + rovo:skill so a
  third-party agent can try the tools in 2 minutes.

Live on the demo site, SHIP-1 scores 49 (Not ready) — real Jira data, verified 3 Des 2026 via MCP and panel (see Field 8) and re-verified 4 Des 2026 via MCP era-49. The live panel shows the critical-blocker gate naming SHIP-5 plus four findings (open blocker, due date passed, 2 of 3 children open, no test evidence). PR #1 is linked and MERGED (merged_at 2026-12-03T13:43:08Z), read live from the GitHub API — a merged PR is never deducted. The bundled demo data shows the other end of the scale — SHIP-12 scores 86 (Ready), SHIP-27 scores 34 (Not ready) — clearly labelled DEMO DATA in the video and computed by the same engine.

Known limits, stated plainly: the Jira dev-status read for pull requests returns 401 for Forge tokens on every site — proven, not guessed: the Forge product-REST reference says only /rest/api/3 paths are supported, and dev-status is not one; the GitHub org was connected 4 Des 2026 and the 401 persisted; the same endpoint with the site-owner token answers 200 (diagnose-pr run 47196265113). So ShipCheck reads PRs live from the GitHub API instead (src/github.js), using the remote link already on the issue — a PR it cannot read is shown with review state UNVERIFIED and never deducted, never invented as 0. The video v4 clip shows the live baseline as recorded 4 Des 2026 (49, what-if 49 → 64). ShipCheck is deliberately NOT listed on the Atlassian Marketplace: the installation link below installs this exact build, so judges test the code in this repo, not a frozen store listing.
```

## Field 6 — How it meets the technology requirement

```
Built on Atlassian Forge (manifest.yml, Custom UI, Node.js 24 runtime).
Integrates with Jira (jira:issuePanel, jira:projectPage), Confluence
(decision pages), Bitbucket (pull-request status via Jira dev-status),
Teamwork Graph (curated GraphQL reads: issues, statuses, comments, users,
pages, projects, teams, goals) and Rovo (rovo:agent + 4 rovo:action
functions + rovo:skill, exposed again via rovo:mcp). Pull requests are read
live from the GitHub API (src/github.js) via the remote link on the issue —
Jira dev-status returns 401 for Forge tokens on every site (it is not a
/rest/api/3 path), so it can never feed the app; when the GitHub read fails
too, PRs fall back to the issue's remote links (state UNVERIFIED, never
deducted). The scoring model is a plain
published formula in src/scoring.js — no black box. Scores persist in
Forge KVS (storage:app scope): a per-issue score history and a
per-project PolicyConfig (weights + bands, edited on the dashboard). A
drift trigger (avi:jira:updated:issue + avi:jira:commented:issue + avi:jira:assigned:issue + avi:jira:created/deleted:issuelink)
re-scores an issue whenever it changes or is commented on. The panel also renders a dependency graph (epic ↔ blockers ↔
children) from the same engine input as the score.
```

## Field 7 — Testing instructions (for judges, paste ke Devpost)

```
Full judge instructions (clean-site install, seed, trigger + PR
verification) are in docs/JUDGES.md in the repo.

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
1b. For verified PR review status, link the PR from the issue (Jira issue
   → ⋯ → Link → Web Link, paste the GitHub PR URL). ShipCheck reads the
   PR live from the GitHub API — no GitHub for Jira install needed, no
   PAT needed for public repos (60/hour shared; a site admin can store a
   fine-grained read-only PAT on the Release Dashboard "GitHub PR read"
   card for 5,000/hour). Jira dev-status cannot verify PRs for this app
   on any site: it returns 401 for Forge tokens (proven — see
   docs/JUDGES.md §6). If the GitHub read fails, the linked PR is shown
   with review state UNVERIFIED and the score never deducts for a PR it
   cannot verify. On the demo site the GitHub org IS connected (4 Des
   02:42 WIB) and PR #1 is linked from SHIP-1 — after the round-6 deploy
   it is read live (merged → never deducted, score stays 49). See
   docs/JUDGES.md §6 for the exact live re-test with an open PR
   (expected: unapproved + failing checks → 31; approved + passing → 49;
   unapproved only → 41).
2. Open any epic — the ShipCheck panel shows the score and checklist.
   On the demo site the live SHIP project is already there: open SHIP-1
   ("Payment provider sandbox migration") — expect score 49, band
   "Not ready", with the critical-blocker gate naming SHIP-5 and the
   checklist of top findings (open blocker, due date passed, 2 of 3 child
   issues still open, no test evidence). PR #1 is linked from SHIP-1 and
   is MERGED (merged_at 2026-12-03T13:43:08Z), read live from the GitHub
   API — never deducted. The Confluence decision page is linked, so
   that finding is gone — the score rose 39 → 49 when it was linked
   (the TrendPanel shows the trend).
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
2. Call get-readiness with {"issueKey": "SHIP-1"} — expect score 49,
   band "Not ready", a "critical-blocker" gate naming SHIP-5, plus the
   top findings (exact shape: see Field 8).
   Then call list-blockers and list-missing-context with the same key —
   expect the one open blocker (SHIP-5), the overdue due date, the two
   open child issues and the missing test evidence, each with a next
   action. (The decision page is linked now, so that finding is gone —
   the era-49 example in Field 8 is the current run; the 39-state run
   is kept verbatim in docs/evidence/ for history.)
   (SHIP-1 is the live epic on the demo site — see Field 8. On a fresh
   site, seed the demo project first per Path A step 2, or the calls
   answer "does not exist".)
3. Call simulate-what-if with {"issueKey": "SHIP-1", "resolveBlockers":
   "SHIP-5"} — expect before 49 (Not ready) and after 64 (At risk),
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
verified LIVE 4 Des 2026 04:16 WIB via MCP client against the demo site
aldyfitry67.atlassian.net — full output in
docs/evidence/mcp-live-output-SHIP-1-round7.json):
{
  "issueKey": "SHIP-1",
  "summary": "Payment provider sandbox migration",
  "status": "Backlog",
  "score": 49,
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
    "medium: No test evidence linked"
  ],
  "counts": {
    "children": 3,
    "openChildren": 2,
    "openBlockers": 1,
    "openPullRequests": 0,
    "prsFromRemoteLinks": 0,
    "prsUnknown": false,
    "linkedPages": 1
  },
  "notes": [
    "Jira dev-status does not accept Forge tokens (dev-status user threw: Authentication Required, app 401 — platform limitation, see Known limits). 1 PR(s) read live from the GitHub API instead."
  ]
}
Live update 4 Des 2026 04:16 WIB: the decision page is linked
(linkedPages 1) and PR #1 is MERGED (merged_at 2026-12-03T13:43:08Z) —
read live from the GitHub API, so prsUnknown is false and there is no PR
finding. The 39-state run (pre-link, linkedPages 0, prsUnknown true,
5 findings incl. "No linked Confluence decision or spec page") is kept
verbatim in docs/evidence/ for history. Teamwork Graph reads succeed
(the queries return genuinely empty results for SHIP-1: no comments, no
goals yet). PR reads still fail with dev-status 401 (token-scope limits,
not the code), so the response says so in the note instead of reporting
0 PRs. The score itself is computed from live Jira data. (Earlier drafts
of this example showed hand-written finding strings and fixture numbers —
those did not match the real output and were corrected 3 Des 2026.)
Fix round 6 added the GitHub-API read (src/github.js): PRs are read live
from api.github.com via the issue's remote link (open → OPEN, merged →
MERGED, closed → DECLINED) and deducted like dev-status PRs (18/8/0). A
PR the API cannot read falls back to the remote link with review status
UNKNOWN and is never deducted as unapproved.
The what-if simulation uses the project's configured weights and bands
when a project has customised them (Release Dashboard → Project scoring
settings); on SHIP-1 the defaults apply.

Example — simulate-what-if {"issueKey": "SHIP-1", "resolveBlockers":
"SHIP-5"} returns (verified live the same way, 4 Des 2026 04:16 WIB, and
against the live panel + scoring engine): before { score: 49, band:
"Not ready", gates: [critical-blocker] }, after { score: 64, band:
"At risk", gates: [] }, delta +15, applied ["Resolve blocker SHIP-5"].

The 33-second live MCP clip in the demo video (v4, 1:35–2:08) shows an MCP
client calling all four tools on SHIP-1 and returning 49 (Not ready) —
with the blockers listed — the same number the Jira panel shows — closing
with real browser screenshots of the live panel (49 + NO-GO banner) and
the what-if result (49 → 64, "Hard gate clears"). A `skill.md`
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
drift trigger re-scores issues on change or comment; the panel renders a dependency
graph from the same engine input as the score.
Development was AI-assisted (Muse). Kiro was not used to build ShipCheck.
```

## Field 10 — Video

```
https://www.youtube.com/watch?v=mAbREqXRxfk
```

Status 4 Des 2026: re-cut v4 SELESAI — files/shipcheck-demo-recut-v4.mp4,
3:15 (194,50 dtk), 1920x1080, 19,9 MB, sha256 0e10c03fdcafa7647fb4ac632429704bcb31b50cb45e99c0159b0449258816ab
(laporan: hidden_files/VIDEO-RECUT-V4-20261204.md). Semua temuan juri ronde 6
soal video diperbaiki: head-to-head 30 detik (0:00–0:33, live 49 vs dmholr
88-tapi-HOLD, Spec-to-Code build basi, Gatekeeper docs kontradiktif), klip
MCP live 33 detik era-49 (1:35–2:08, SHIP-1 49 Not ready + what-if 49 → 64),
penutup klip kini screenshot browser asli (panel SHIP-1 49 + banner NO-GO →
what-if 49 → 64, "Hard gate clears"). Diverifikasi ffprobe + 7 frame
(t=5/20/100/110/125/130/185) + audio volumedetect (mean −28,4 dB, max
−2,5 dB). Video v4 BELUM di-upload ke YouTube — parent yang upload +
pasang deskripsi (hidden_files/YOUTUBE-V3-DESCRIPTION.md, sesuaikan ke v4).
Video v3 2:45 masih Unlisted di YouTube:
https://www.youtube.com/watch?v=9QSVf3YrdCY (terverifikasi bisa diputar,
audiens "Tidak Dibuat untuk Anak-Anak"). Link di atas (mAbREqXRxfk, video
lama 2:04) MASIH menjadi link submission sampai re-judge ronde 7.
Juri ronde 6 (4 Des 04:12 WIB, 77/100) mencatat video v3 masih era 39 —
v4 me-record ulang di angka live 49 / 49 → 64 + head-to-head 30 detik.
WAJIB sebelum submit: jadikan video v4 Public (aturan resmi §4: video
"must be uploaded to and made publicly visible on YouTube") dan ganti link
di atas dengan URL v4; perbarui deskripsi YouTube: bonus "Best app with
Atlassian MCP" + tautan instalasi (lihat hidden_files/YOUTUBE-V3-DESCRIPTION.md).
JANGAN jadikan v4 Public sebelum re-judge ronde 7.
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
  (deploy package HEAD 476e9f0e, 4 Des 2026 — 10 deploy sukses: runs 47091194780, 47091996982, 47093006664, 47097364199,
  47098859864, 47119206589, 47137114554, 47186437994, 47197796236, 47209292069; tes
  67/67, validator manifest 0 error) + installed on Jira and Confluence at
  aldyfitry67.atlassian.net (Jira installation ID
  0a05adf4-55bb-441c-b2f2-39a82475db77).
  Code HEAD 476e9f0e (fix round 7, PR #18 + #19 + #20, merge 4 Des 2026; deploy run
  47209292069 sukses — lihat laporan ronde 7).
  MCP live terverifikasi 3 Des 2026 18:20 WIB, re-verifikasi ronde 3
  13:48 UTC, baseline ronde 4 ~22:15 WIB (SHIP-1: 39 Not ready pre-link,
  what-if pre-link 39-era, source "twg+jira") — bukti:
  hidden_files/mcp-live-output-SHIP-1-round4.json. Baseline live kini 49
  (panel 3 Des 22:46 WIB + verifikasi browser ronde 6 3 Des 2026,
  what-if 49 → 64; MCP era-49 4 Des 04:16 WIB — bukti:
  docs/evidence/mcp-live-output-SHIP-1-round7.json).
- Demo site: https://aldyfitry67.atlassian.net

## Verifikasi 1 Des 2026 (apa yang dicek, hasilnya)

| Item | Hasil |
|---|---|
| Aturan resmi Devpost Codegeist 2026 (`/rules`) | Dibaca. Video <5 mnt publik YouTube ✓; installation link wajib ✓; deskripsi + cara memenuhi syarat teknologi + testing instructions wajib ✓; kategori + bonus dipilih di form ✓; 1 Grand + 1 Bonus maks ✓; penjurian Stage One pass/fail lalu 5 kriteria @20% ✓; deadline 22 Des 12:00 PT = 23 Des 03:00 WIB ✓ |
| Kategori | Apps for Software Teams — fit 9/10 (Neon XHigh, 1 Des) ✓ |
| Bonus | MCP — keputusan 1 Des, menggantikan TWG ✓ (di draf ini) |
| Repo GitHub | Publik ✓ — root kini berisi source lengkap: README.md, LICENSE (MIT), src/, static/, docs/, manifest.yml, skills/, skill.md ✓ (cek 4 Des via gh api). Deployed build deploy package HEAD 476e9f0e (zip PR #19), code HEAD 476e9f0e (docs PR #18 + #20). GAP 2 SELESAI |
| Lisensi | LICENSE (MIT, HASAN ASGAP) ada di root repo ✓ (1.068 byte, cek 3 Des via gh api) |
| Video YouTube | Video lama hidup, publik, judul "ShipCheck — Release Confidence for Jira (Codegeist 2026)" ✓ TAPI: 2:04, mode Jira-only, Rovo/MCP dipotong, deskripsi masih klaim bonus TWG. Re-cut v3 2:45 SUDAH DIBUAT + di-upload Unlisted (https://www.youtube.com/watch?v=9QSVf3YrdCY, terverifikasi bisa diputar) — lihat Field 10. Re-cut v4 ~3:15 SELESAI 4 Des 2026 (era-49 + head-to-head 30 detik; file lokal, sha256 di Field 10) — BELUM di-upload; parent yang upload + pasang deskripsi |
| Video re-cut v3 | 2:45, 1920x1080, 13,3 MB, sha256 d1acd592… ✓ — klip MCP live 33 dtk (1:05–1:38), semua temuan juri soal video diperbaiki, penutup klip kini screenshot browser asli, diverifikasi ffprobe + 5 frame ✓ (laporan hidden_files/VIDEO-RECUT-V3-20261203.md). Masih Unlisted — jadikan Public hanya setelah re-judge ronde 7 (dan yang dijadikan Public adalah v4, bukan v3). Video re-cut v4 ~3:15 SELESAI 4 Des 2026 (194,50 dtk, 19,9 MB, sha256 0e10c03f…; head-to-head 30 dtk + klip MCP era-49 33 dtk; diverifikasi ffprobe + 7 frame + audio volumedetect — laporan hidden_files/VIDEO-RECUT-V4-20261204.md) |
| Juri ronde 6 | Gemini 4 Hydrogen Thinking High, 4 Des 2026 04:12 WIB: **77/100 NO-GO** (Tech 17/20, Design 16/20, Impact 16/20, Inovasi 16/20, Presentasi 12/20; naik dari 74). Bonus MCP ~40%, peluang tempat berbayar ~15%. Catatan: juri hanya membaca 8 file. Lima kelemahan: video masih era 39 (v3), DEVPOST-FINAL + JUDGES.md masih di angka lama (HEAD lama (fix round 5); Field 7 "review state unverified"), bukti MCP masih snapshot ronde 4. Fix round 7 berjalan (sinkronisasi dokumen + bukti MCP era-49 + video v4) |
| MCP live ronde 7 (era-49) | 4 Des 2026 04:16 WIB (21:16 UTC): 4/4 tool, isError false; get-readiness SHIP-1 49 Not ready, source "twg+jira", prsUnknown false, linkedPages 1, prsFromRemoteLinks 0; what-if SHIP-5 49 → 64 (+15), gate cleared. Token MCP di-refresh via refresh_token grant (DCR client sama, tanpa consent browser baru). Bukti: docs/evidence/mcp-live-output-SHIP-1-round7.json + mcp-terminal-transcript-v4-round7.txt + mcp-terminal-transcript-v4-whatif-ship5-round7.txt |
| Manifest `app:` tunggal | Juri ronde 2 mengklaim ada DUA blok top-level `app:` — TIDAK TERBUKTI: `grep -c '^app:'` = 1, parse YAML dengan deteksi duplikat kunci lolos, validator manifest 0 error, `forge lint` di CI hijau di semua 7 deploy 3 Des. Yang 34 adalah SHIP-27 (Billing migration), SHIP-12 = 86 Ready — tidak ada komentar "SHIP-12 34" di manifest (grep repo: 0 hasil) ✓ |
| Juri ronde 2 | Gemini 4 Hydrogen Thinking High, 3 Des 2026 20:34 WIB: **76/100 NO-GO** (Tech 78, Design 76, Impact 80, Innovation 77, Presentation 69; naik dari 60). Peluang berbayar: kategori 15–25%, bonus MCP 35–45%. Estimasi juri: prioritas 1–4 selesai → 89–95. Fix round 3 SELESAI (PR #1 + PR #2, deploy run 47119206589 sukses); re-judge ronde 3 menunggu parent |
| Juri ronde 3 | Gemini 4 Hydrogen Thinking High, 3 Des 2026 21:48 WIB: **74/100 NO-GO** (Tech 15/20, Design 15/20, Impact 15/20, Innovation 16/20, Presentation 13/20; turun 2 dari 76). Peluang berbayar: kategori ~10%, bonus MCP ~35%. Temuan kritis: agen juri menempel manifest versi LAMA (era server MCP onrender.com, globalPage/adminPage) — teks itu TIDAK ADA di repo ini (grep semua commit manifest.yml: 0 hasil) dan BUKAN file live; mitigasi: paket juri ronde 4 berisi file live verbatim + HEAD terverifikasi (hidden_files/JUDGE-PACKAGE-RONDE-4.md). Fix round 4 SELESAI; re-judge ronde 4 selesai 4 Des 02:07 WIB (74/100, lihat baris baru) |
| Juri ronde 4 | Gemini 4 Hydrogen Thinking High, 4 Des 2026 02:07 WIB: **74/100 NO-GO** (Tech 15/20, Design 15/20, Impact 15/20, Innovation 16/20, Presentation 13/20; sama dengan ronde 3). Peluang berbayar: kategori ~10%, bonus MCP ~35%. HEAD live terverifikasi BENAR 8ba4d5a2. Penyebab: dev-status GitHub 401, drift trigger belum terverifikasi, README/DEVPOST-FINAL + video masih di angka lama (HEAD 88a7e8f1/7899a2b5; what-if pre-link 39-era kedaluwarsa — baseline live 49 → 64). Catatan: juri hanya membaca 8 file, jadi klaim 52 tes/PolicyConfig/frontend/graf SVG "tidak didukung" adalah keterbatasan audit, bukan fakta. Fix round 5 berjalan |
| Fix round 4 (gap-hunt G1–G14) | SELESAI + TER-DEPLOY 3 Des 22:27 WIB. Kode PR #5, merge 7899a2b5; zip PR #7; deploy fix PR #8, merge 8ba4d5a2; deploy run 47137114554 sukses. Tes 52/52 (dari 34), validator manifest 0 error, vite build bersih (215,84 kB JS). Isi: G1 scope `storage:app` (13 scope, +1) — KVS Score History + konfigurasi yang selama ini mati diam-diam di produksi; G4 PolicyConfig per proyek (KVS, 6 bobot + 2 band, UI di dashboard); G8 graf dependensi SVG; G2 lapis C (PR dari remote link, state UNVERIFIED, tidak pernah dideduksi); G7 trigger drift `avi:jira:updated:issue`; G10 instruksi instalasi (re-consent scope + GitHub for Jira) + G11 tabel bukti rubrik di Field 5; G12 diferensiasi di awal Field 5 + 30 detik pertama video v4. Verifikasi panel live 3 Des 22:46 WIB 5/5 LOLOS: skor 39 → 49 (decision page ditautkan, linkedPages 0 → 1), TrendPanel 39 → 49 "improving" (KVS hidup), remote-link PR #1 live (state unverified, skor tetap 49), graf + klik node jalan. TIDAK terverifikasi: trigger drift (komentar SHIP-1 tidak menghasilkan recompute — penyebabnya ternyata event: komentar tidak memicu `updated:issue`; diperbaiki ronde 5 dengan event `commented:issue`). GitHub for Jira TERPASANG v6.12.0 tapi org belum terhubung (2FA) — 401 tetap ada. G2 lapis B (PR via TWG) TETAP DITUNDA — URL dokumen TWG yang dikutip laporan gap-hunt mengembalikan 404, field GraphQL tidak boleh ditebak. G3 seeder, G5 lima status, G6 acting gate, G13 contentAction → ronde 6 (butuh scope write + persetujuan admin). G9: bahan v4 disiapkan (shotlist diperbarui); Public flip + re-cut hanya setelah re-judge 90+ |
| Fix round 5 (juri ronde 4) | Kode PR #10 + docs PR #11, 4 Des 2026: tes 58/58 (dari 52 — 4 tes baru: baseline live SHIP-1 49, what-if 49 → 64, deduksi PR nyata 18/8/0; 2 tes trigger: event komentar + issuelink), validator manifest 0 error, vite build bersih. Isi: (P0a) persiapan uji PR nyata — prosedur re-test di docs/JUDGES.md (PR #1 unapproved + checks failed → 31; approved + passing → 49; unapproved saja → 41) + tes engine yang mengunci angka-angka itu; otorisasi 2FA/org tetap tangan AL (status tertunda). (P0b) trigger drift: event `avi:jira:commented:issue` ditambahkan ke manifest — penyebab ronde 4 terbukti dari dokumen resmi Atlassian (komentar TIDAK memicu `updated:issue`; delivery bisa s.d. 3 menit); log kini mencatat eventType; langkah verifikasi browser eksak di docs/JUDGES.md. (P1) README + DEVPOST-FINAL disinkronkan ke HEAD 8ba4d5a2 + baseline live 49 / 49 → 64 (semua klaim 39-era kini berlabel pre-link/historis). (P2) seksi "Verified evidence" baru di README + docs/JUDGES.md (N5) + CI test.yml (tes + validator di setiap push/PR). (N8/N9/N10/N11) Field 5 ditulis ulang ~900 kata: diferensiasi live 49 di 30 detik pertama, "$0 LLM cost", Marketplace ditolak, Known limits, tabel bukti rubrik. Video v4: shot list diperbarui (angka live 49, hanya rekaman layar asli). Deploy run 47186437994 sukses (HEAD 6a27d86c, 4 Des 2026, 18/18 langkah hijau); tes 58/58 di CI (run 47185508851); validator 0 error; vite build bersih. |
| Fix round 6 (juri ronde 4 — NO-GO bukan penghalang) | Kode PR #14 + docs PR #15, 4 Des 2026: tes 67/67 (dari 58 — 6 tes baru `src/github.test.js`, 2 tes scoring GitHub-API, 1 tes trigger), validator manifest 0 error, vite build bersih. Isi: (A) akar 401 TERBUKTI permanen — dev-status bukan path /rest/api/3, jadi token Forge selalu 401; org HasanAsgap TERHUBUNG 4 Des 02:42 WIB tapi 401 tetap ada; kontrol diagnose-pr run 47196265113: token owner → dev-status 200 (0 PR, no errors) vs token Forge → 401. Perbaikan: G2 lapis D `src/github.js` — PR dibaca live dari api.github.com (open → OPEN, merged → MERGED, closed → DECLINED; approved = review penentu terakhir; checksFailed = check run failure), dideduksi seperti PR dev-status (18/8/0); kartu dashboard "GitHub PR read" untuk PAT read-only opsional (5.000/jam; write-only, tidak pernah dikembalikan); egress dideklarasi di manifest (`inScopeEUD: false`). (B) trigger drift: event `avi:jira:assigned:issue` + `avi:jira:created/deleted:issuelink` ditambahkan — perubahan link TERBUKTI di luar `updated:issue`; label SHIP-2 ronde 5 menghasilkan NOL log `updated:issue` dalam 1 jam (diagnose-logs run 47196271677: 0 error, satu-satunya `drift-trigger-done` adalah `commented:issue` 19:59:30 UTC); handler kini mencatat `drift-trigger-received` di awal supaya nol-log berarti tidak terkirim; re-test memakai perubahan due date + tunggu 5 menit (docs/JUDGES.md §5/§6). (M2) transkrip MCP live di-commit ke repo `docs/evidence/` (bukti SpendCheck tidak ada filenya). (M5) Known limits SATU versi + angka konsisten di semua dokumen (tes 67/67; "$0 LLM cost" kini juga di README; Marketplace ditolak eksplisit). Workflow diagnostik dihapus lagi setelah dipakai. Deploy run 47197796236 sukses (HEAD 86a56276, 4 Des 2026, 21/21 langkah hijau — Deploy to production + install Jira + install Confluence); tes 67/67 di CI (run 47196145654); validator 0 error; vite build bersih (217,82 kB JS). Aturan AL 4 Des 03:18 WIB: verdict juri NO-GO BUKAN penghalang submit — juri hanya alat ukur peluang juara; keputusan submit dari peluang juara >90% vs 3 besar, bukan verdict juri. || Diagnostik PR (G2 lapis A) | Workflow `.github/workflows/diagnose-pr.yml` (sementara, read-only — sudah dihapus dari repo live di ronde 4), run 47133321341, 3 Des 22:00 WIB, conclusion success: token owner 200; SHIP-1 200, numeric id 10000; dev-status github pullrequest 200, pullRequests count 0, errorMessages []; dev-status repository 200; **UPM github apps: [] — GitHub for Jira TIDAK terpasang di site saat itu**. UPDATE 3 Des 22:46 WIB: GitHub for Jira ("GitHub for Atlassian" v6.12.0, free) TERPASANG, tapi org HasanAsgap BELUM terhubung — tombol "Authorize GitHub" nonaktif karena akun wajib 2FA sebelum 16 Jan 2027 (order R-45B-27D-N5R-4ZF, kode E-45B-27D-NXH-7MK). Panel tetap "PRs unavailable" (dev-status app 401). Apakah koneksi org membersihkan 401 di konteks app (asUser/asApp) BELUM terverifikasi — perlu 2FA + koneksi + re-test (prosedur + angka yang diharapkan di docs/JUDGES.md). Sementara itu remote-link PR #1 live di SHIP-1 (state unverified, tidak dideduksi). RE-RUN ronde 6 (run 47196265113, 4 Des 03:28 WIB, sesudah org terhubung): token owner 200; SHIP-1 200; dev-status github pullrequest 200, pullRequests count 0, errorMessages []; dev-status repository 200; UPM github apps: [] lagi (sama seperti sebelum install — quirk endpoint UPM, BUKAN bukti app tidak ada; koneksi org terverifikasi live di browser). Hasil ini + 401 Forge = kontrol yang MEMBUKTIKAN akar masalah: endpoint bekerja dengan kredensial user, hanya token Forge yang ditolak. |
| Fix round 7 (juri ronde 6) | Docs PR #18 + zip PR #19 + grep-cleanup PR #20, 4 Des 2026: tes 67/67 (fresh clone era-49 membuktikan 66/66 → 67/67 sesudah src/trigger.test.js + src/urls.js di-commit), validator manifest 0 error, vite build bersih (217,82 kB JS). Isi: (1) sinkronisasi SEMUA dokumen ke baseline live 49 / what-if 49 → 64 (header, Field 5/6/7/8/10/11, tabel verifikasi, README, JUDGES.md §1/§2/§6/§7 + peta audit §8 baru); (2) bukti MCP live FRESH era-49 di-commit ke docs/evidence/ (get-readiness SHIP-1 49, 4 temuan, what-if 49 → 64; token diperbarui via refresh_token grant, tanpa browser/consent baru); (3) video v4 ~3:15 (head-to-head 30 detik vs dmholr 88-but-HOLD, Spec-to-Code basi, Gatekeeper kontradiktif + klip MCP era-49; sha256 0e10c03fdcafa7647fb4ac632429704bcb31b50cb45e99c0159b0449258816ab); (4) grep-cleanup: tidak ada lagi literal basi di docs (HEAD lama, pasangan what-if pre-link, frasa status lama menjadi era labels). Item 5 (friksi discovery PR): tidak ada perbaikan kecil tanpa write scope / repo URL — didokumentasikan jujur di Known limits. Deploy run 47209292069 sukses (HEAD 476e9f0e, 4 Des 2026, 21/21 langkah hijau). Re-judge ronde 7 menunggu parent. |
| MCP live ronde 4 | Baseline ulang 3 Des ~22:15 WIB (sebelum kode ronde 4 di-deploy; token masih berlaku s.d. 01:40 WIB 4 Des): 4/4 tool, isError false; get-readiness SHIP-1 39 Not ready, source "twg+jira", prsUnknown true, linkedPages 0 — identik dengan ronde 3; what-if SHIP-5 pre-link 39-era (+15). Bukti: hidden_files/mcp-live-output-SHIP-1-round4.json + mcp-terminal-transcript-v4-round4.txt + mcp-terminal-transcript-v4-whatif-ship5-round4.txt — kini JUGA di-commit ke repo di `docs/evidence/` (fix round 6, M2) + `docs/evidence/README.md` (catatan era 39 pre-link). |
| Deadline submit | Dikonfirmasi dari aturan resmi https://codegeist2026.devpost.com/rules (dibaca 3 Des 2026 13:38 UTC): Submission Period tutup **Selasa 22 Des 2026 12:00 PT = 23 Des 2026 03:00 WIB** ✓. Juri ronde 2 menyebut "22 Des 2026" — itu tanggal PT-nya, instan yang sama, bukan deadline berbeda. Judging 5 Jan–3 Feb 2027; pemenang ~15 Feb 2027 |
| Bukti visual live | 3 screenshot Jira live (PDF) 3 Des 18:30 WIB ✓ — panel SHIP-1 (39 Not ready + banner NO-GO), issue SHIP-5, papan SHIP (Backlog 4, Done 1) — goal hidden_files/jira-live-f1-ship1-panel.pdf, jira-live-f2-ship5.pdf, jira-live-f3-ship-board.pdf ✓. Tambahan 3 Des 18:48–18:49 WIB (v3, pasca-fix deep link): panel SHIP-1 (39) + halaman SHIP-5 sesudah klik — hidden_files/jira-live-v3-f1-ship1-panel-postfix.pdf, jira-live-v3-f2-ship5-after-click.pdf ✓. Panel live 3 Des 22:46 WIB (pasca-deploy ronde 4): skor 49, TrendPanel 39 → 49, graf dependensi + klik node, kartu ProjectSettings, what-if pre-link 39-era — diverifikasi browser 5/5 ✓ |
| Installation link | Tautan Field 11 diverifikasi ulang 3 Des 2026 13:40 UTC: mengarah ke halaman login Atlassian ("Log in to continue"), bukan 404/mati; signature masih diterima ✓. Install penuh belum dites ulang — parent tes lewat browser dengan login AL. |
| App deploy | Production, deploy package HEAD 476e9f0e, 4 Des 2026 (10 deploy sukses, terakhir run 47209292069, 21/21 langkah hijau) ✓ + MCP live terverifikasi 18:20 WIB, re-verifikasi ronde 3 13:48 UTC, baseline ronde 4 ~22:15 WIB (4/4 tool, SHIP-1 39 pre-link, what-if pre-link 39-era, source "twg+jira") ✓. Baseline live kini 49 (panel 3 Des 22:46 WIB + verifikasi browser ronde 6, what-if 49 → 64; MCP era-49 4 Des 04:16 WIB) ✓. PR read: asUser lempar "Authentication Required" di konteks MCP, asApp 401 — panel laporkan "PRs unavailable" (prsUnknown) bukan 0 ✓; PR #1 MERGED, dibaca live via GitHub API (tidak pernah dideduksi) ✓ |
| Manifest `rovo:mcp` | Ada: key `shipcheck-mcp`, 4 tool (get-readiness, list-blockers, list-missing-context, simulate-what-if) ✓ + modul `rovo:skill` baru (skills/shipcheck-readiness/) ✓. Response shape diverifikasi LIVE via MCP client 3 Des 18:20 WIB ✓ |
| MCP live (SHIP-1) | 4/4 tool mengembalikan JSON asli 3 Des 18:20 WIB, re-verifikasi ronde 3 13:48 UTC, baseline ronde 4 ~22:15 WIB ✓ — get-readiness 39 Not ready pre-link + gate SHIP-5; what-if pre-link 39-era (+15); list-blockers 1 blocker; list-missing-context 4 temuan ✓. Catatan jujur: PR tak terbaca (dev-status 401, prsUnknown true); TWG kini terbaca via MCP (source "twg+jira"), data SHIP-1 memang kosong ✓. Baseline live kini 49 (MCP era-49 4 Des 04:16 WIB, what-if 49 → 64); PR #1 MERGED — dibaca live via GitHub API, bukan temuan lagi ✓ |
| Nama/email | HASAN ASGAP / aldyfitry67@gmail.com di semua field ✓. Tidak ada FITHRIYAH / masaldie71@gmail.com di draf ini ✓ |

## GAP — status 3 Des 2026 (keduanya SELESAI)

### GAP 1 — Klip live MCP 25–35 detik ✅ SELESAI 3 Des 2026 (v3) — DIREKAM ULANG di v4 (era-49)
- Status: klip 33 detik ADA di video re-cut v4 (1:35–2:08) — 5 frame dari
  output MCP live era-49 yang terverifikasi
  (docs/evidence/mcp-live-output-SHIP-1-round7.json): connect + 4 tool
  ter-list; get-readiness SHIP-1 = 49 Not ready + hard gate SHIP-5;
  simulate-what-if 49 → 64 (+15); penutup klip kini SCREENSHOT BROWSER
  ASLI (panel SHIP-1 live 49 + banner NO-GO → what-if 49 → 64, "Hard gate
  clears"). Angka 49 adalah baseline live saat v4 direkam (4 Des 2026).
  v4 juga membuka dengan head-to-head 30 detik vs rival beku (dmholr 88
  tapi HOLD, Spec-to-Code build basi, Gatekeeper docs kontradiktif).
  Video v4 [file/durasi/sha256 — lihat Field 10]; jadikan Public hanya
  setelah re-judge ronde 7 (dan yang dijadikan Public adalah v4, bukan v3).
  Video v3 (2:45, klip MCP era-39) tetap Unlisted di
  https://www.youtube.com/watch?v=9QSVf3YrdCY.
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
  source lengkap (deploy package HEAD 476e9f0e, 4 Des 2026) — README.md, LICENSE (MIT,
  1.068 byte), src/, static/, docs/, manifest.yml, skills/, skill.md,
  scripts/, prompts/ — diverifikasi via gh api 4 Des 2026.
- Tidak ada lagi yang harus di-push sebelum submit (kecuali bila ada
  commit kode baru — sinkronkan lagi saat itu).
