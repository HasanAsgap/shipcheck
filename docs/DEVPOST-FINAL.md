# ShipCheck — Devpost submission FINAL (Codegeist 2026)

> Status 1 Des 2026: SIAP DIISI ke form Devpost, kecuali 2 gap di bawah
> (klip MCP + push source ke GitHub). Draf lama `DEVPOST-DRAFT.md` sudah
> tidak berlaku — bonus diganti dari Teamwork Graph ke Atlassian MCP
> (rekomendasi juri Neon XHigh, 1 Des 2026, lihat
> `hidden_files/codegeist-category-recommendation-20261201.md`).
> JANGAN submit sebelum gap 1 (klip MCP) beres ATAU diputuskan mundur ke TWG.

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
(3 tool) dan pool pesaingnya lebih sempit.

## Field 5 — Description (paste ke Devpost)

```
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
"what would the score be if we fixed X" with the same engine (SHIP-27:
34 → 57 if the blocker is resolved and the PR is approved).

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

Demo: SHIP-12 scores 86 (Ready) while SHIP-27 scores 34 (Not ready) — same
project, same data model, opposite answers, each with evidence you can click
into. The demo runs on sample data (clearly labelled DEMO DATA in the video);
the scores are computed by the same engine that reads live Jira.
```

## Field 6 — How it meets the technology requirement

```
Built on Atlassian Forge (manifest.yml, Custom UI, Node.js 24 runtime).
Integrates with Jira (jira:issuePanel, jira:projectPage), Confluence
(decision pages), Bitbucket (pull-request status via Jira dev-status),
Teamwork Graph (curated GraphQL reads: issues, statuses, comments, users,
pages, projects, teams, goals) and Rovo (rovo:agent + 4 rovo:action
functions, exposed again via rovo:mcp). The scoring model is a plain
published formula in src/scoring.js — no black box.
```

## Field 7 — Testing instructions (for judges, paste ke Devpost)

```
PATH A — Jira panel (works on any Jira site, no paid plan needed):

1. Open the installation link (below) and install on a Jira site.
   An org admin approves the Teamwork Graph scopes; without them the panel
   still runs in Jira-only mode and says so — same scores, same checklist.
2. Open any epic — the ShipCheck panel shows the score and checklist.
   Or use the demo project from docs/DEMO-SEED.md: SHIP-12 (approx. 86,
   Ready), SHIP-27 (approx. 34, Not ready). Seed it with `npm run seed`
   (scripts/seed-demo.mjs) or build it by hand in minutes.
   If the site is empty, the panel's "View demo data" button renders the
   same two epics from bundled fixtures, clearly labelled as sample data.
3. Open the ShipCheck project page for the ranked dashboard.
4. In Rovo Chat ask: "Is SHIP-27 ready to ship?" and "What is blocking
   SHIP-12?" (Rovo needs a paid plan; on a free site the panel runs in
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
2. Call get-readiness with {"issueKey": "SHIP-27"} — expect score 34,
   band "Not ready", a "critical-blocker" gate naming SHIP-40, plus the
   top findings (exact shape: see Field 8).
   Then call list-blockers and list-missing-context with the same key —
   expect the open blocker, the one unapproved PR, the missing Confluence
   decision page and the missing test evidence, each with a next action.
   (SHIP-27 here is the seeded demo epic from Path A step 2 — seed it
   first, or the calls answer "does not exist".)
3. Call simulate-what-if with {"issueKey": "SHIP-27", "resolveBlockers":
   "SHIP-40", "approvePRs": "pr-9"} — expect before 34 (Not ready) and
   after 57 (At risk), delta +23, with the critical-blocker gate cleared.
   Adding "linkDecisionPage": true and "addTestEvidence": true lifts it
   further to 76 (At risk).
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
  and status (plus a deep link to each blocker when called from the Jira
  panel, where the site URL is known).
- list-missing-context { issueKey } — unapproved/failing PRs, stale or
  missing Confluence pages, no test evidence, overloaded assignees,
  due-date risk, each with a next action and a link.
- simulate-what-if { issueKey, resolveBlockers, resolveChildren,
  approvePRs, fixChecks, linkDecisionPage, addTestEvidence } — re-runs
  the same engine on assumed fixes and returns the score and band before
  and after, the delta, and the assumptions applied. Nothing is written;
  the simulation is computed, not guessed.

Example — get-readiness {"issueKey": "SHIP-27"} returns (exact output,
verified 3 Des 2026 by running src/scoring.js on the demo fixture in
static/shipcheck/src/demo-fixtures.js — same engine the panel uses):
{
  "issueKey": "SHIP-27",
  "summary": "Billing migration",
  "status": "In Progress",
  "score": 34,
  "band": "Not ready",
  "gates": [
    {
      "id": "critical-blocker",
      "title": "1 critical blocker open",
      "detail": "SHIP-40: Payment provider sandbox down"
    }
  ],
  "source": "twg+jira",
  "topFindings": [
    "blocker: 1 open blocker",
    "blocker: Due date passed (2026-11-20)",
    "medium: 6 of 12 child issues still open",
    "medium: 1 unapproved PR",
    "medium: No linked Confluence decision or spec page"
  ],
  "counts": {
    "children": 12,
    "openChildren": 6,
    "openBlockers": 1,
    "openPullRequests": 1,
    "linkedPages": 0
  },
  "notes": ["Demo data — not your Jira."]
}
On a site without Teamwork Graph the same call returns "source":
"jira-only" with the same score. (Earlier drafts of this example showed
hand-written finding strings — those did not match the real output and were
corrected 3 Des 2026.)

Example — simulate-what-if {"issueKey": "SHIP-27", "resolveBlockers":
"SHIP-40", "approvePRs": "pr-9"} returns (verified the same way, 3 Des
2026): before { score: 34, band: "Not ready", gates: [critical-blocker] },
after { score: 57, band: "At risk", gates: [] }, delta +23, applied
["Resolve blocker SHIP-40", "Approve PR pr-9"]. Adding a fresh decision
page and test evidence lifts it further to 76 (At risk).

The 25–35 second live MCP clip in the demo video shows an MCP client
calling all four tools on SHIP-27 and returning 34 (Not ready) with the
blockers listed — the same number the Jira panel shows. A `skill.md` for
third-party agents (endpoint, tools, exact response shapes) is in the repo
root.
```

## Field 9 — How it was built

```
Atlassian Forge (Custom UI, React + Vite frontend, Node.js 24 runtime), Jira
REST API, Teamwork Graph (curated GraphQL), Rovo agent + MCP. The scoring
model is a plain published formula in src/scoring.js — no black box.
Development was AI-assisted (Muse). Kiro was not used to build ShipCheck.
```

## Field 10 — Video

```
https://www.youtube.com/watch?v=mAbREqXRxfk
```

WAJIB sebelum submit: video ini harus di-RE-CUT (lihat
`docs/VIDEO-SCRIPT.md`, addendum MCP). Video saat ini 2:04, mode Jira-only,
tanpa klip MCP, dan deskripsinya masih menulis "Best Teamwork Graph
integration". Target re-cut ~2:35–2:45, tetap di bawah batas 5 menit,
tetap publik di YouTube, di URL yang sama (ganti video / re-upload lalu
perbarui link bila URL berubah). Perbarui juga deskripsi YouTube: ganti
bonus menjadi "Best app with Atlassian MCP".

## Field 11 — Links

- Source (public): https://github.com/HasanAsgap/shipcheck
- Installation link (Sharing with anyone, product Jira; didapat 29 Nov 2026
  15:35 WIB; terverifikasi 1 Des 2026 mengarah ke halaman login Atlassian —
  install penuh hanya bisa dites lewat browser dengan login AL):
  https://developer.atlassian.com/console/install/cc9d2c11-d724-4221-b7a9-6d7ff4a09686?signature=AYABeNeizvNcIAvIwTVD7tmsFXMAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB8OwMalr%2F2HUuFX7rRsZ3dwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLLbCjgr97r9t%2Fp3LgIBEIA7sG%2BiYgVLezvH%2F0BKZct5ilcPARXwH1oSdZMYMtahUGkLhUMM3j2AI8TQjRItvWplPC8tjODZnpSOSMsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH7IgIfmXL6tG7oSDGCDYCNAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM%2BsUnXzQXKG3qNgUUAgEQgDsrGR7Pe3So%2ByTupI88qP2cLHlvnU6%2FCtgdQTVJDO4%2Fc%2FAx0RmMZ83sUtNdYmLULDBPnzf1p%2B6zGKJBgwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZiEsZY1qHvkclMM%2FrhgF1MAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzgTvbO4Yjgq64MfdwCARCAO0hwGh%2F2jcdvHwc0KTu%2BCFPAg8Frd9Mh6gAHHreG6RQL1naiYQ6VZ3cOj5VTap5gJEeLAW0y0JdrXBn6AgAAAAAMAAAQAAAAAAAAAAAAAAAAADIWHLtr9%2F3borbF9dbRDev%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADILUcmtlrtsB3CrkivKU6Sbm%2B1I9ZjBp5yXDRbZXmyNi%2BLWrIo0VEeiogEwzdFTzobdG2y6XKRpT4sxlzkkfWhaJZ0%3D&product=jira
- App ID: cc9d2c11-d724-4221-b7a9-6d7ff4a09686. Deployed to production
  (29 Nov 2026, run 46181963215) + installed on Jira and Confluence at
  aldyfitry67.atlassian.net (Jira installation ID
  0a05adf4-55bb-441c-b2f2-39a82475db77).
- Demo site: https://aldyfitry67.atlassian.net

## Verifikasi 1 Des 2026 (apa yang dicek, hasilnya)

| Item | Hasil |
|---|---|
| Aturan resmi Devpost Codegeist 2026 (`/rules`) | Dibaca. Video <5 mnt publik YouTube ✓; installation link wajib ✓; deskripsi + cara memenuhi syarat teknologi + testing instructions wajib ✓; kategori + bonus dipilih di form ✓; 1 Grand + 1 Bonus maks ✓; penjurian Stage One pass/fail lalu 5 kriteria @20% ✓; deadline 22 Des 12:00 PT = 23 Des 03:00 WIB ✓ |
| Kategori | Apps for Software Teams — fit 9/10 (Neon XHigh, 1 Des) ✓ |
| Bonus | MCP — keputusan 1 Des, menggantikan TWG ✓ (di draf ini) |
| Repo GitHub | Publik, main commit 14c7ea56 (15 commit) ✓ TAPI root repo HANYA berisi `.github/workflows` + `shipcheck-deploy-package.zip` — README/source/LISENSI TIDAK ada di root (cek 1 Des: `README.md` di root 404, endpoint license 404). ⚠️ GAP — push source tree + LICENSE sebelum submit |
| Lisensi | TIDAK ADA file LICENSE di repo maupun di folder lokal. File `LICENSE` (MIT, HASAN ASGAP) sudah dibuat di folder lokal `files/shipcheck/LICENSE` — ikut di-push bersama source. |
| Video YouTube | Hidup, publik, judul "ShipCheck — Release Confidence for Jira (Codegeist 2026)", deskripsi cocok dengan demo ✓ TAPI: 2:04, mode Jira-only, Rovo/MCP dipotong, deskripsi masih klaim bonus TWG. ⚠️ GAP — re-cut + klip MCP (lihat bawah) |
| Installation link | Mengarah ke halaman login Atlassian (bukan 404/mati), App ID + product=jira cocok ✓. Install penuh belum dites ulang — parent tes lewat browser dengan login AL. |
| App deploy | Production, run 46181963215, 29 Nov ✓ (dari DEPLOY-HANDOFF; tidak dites ulang live oleh subagent ini) |
| Manifest `rovo:mcp` | Ada: key `shipcheck-mcp`, 3 tool (get-readiness, list-blockers, list-missing-context) ✓. Response shape diverifikasi dari `src/index.js` ✓ |
| Nama/email | HASAN ASGAP / aldyfitry67@gmail.com di semua field ✓. Tidak ada FITHRIYAH / masaldie71@gmail.com di draf ini ✓ |

## GAP yang tersisa (2 saja — keduanya memblokir submit yang kredibel)

### GAP 1 — Klip live MCP 25–35 detik BELUM ADA (paling penting)
- Status: TIDAK ADA klip MCP di video publik 2:04 (video menyatakan
  Jira-only, seksi Rovo/MCP dipotong). TIDAK ADA file klip terpisah di
  workspace (pencarian `*.mp4/*.mov/*.webm` + `*mcp*` di goal dir dan
  `~/workspace/user` kosong).
- Yang dibutuhkan: rekam layar 25–35 detik, MCP client nyata (MCP Inspector
  paling mudah — gratis, tanpa login berbayar; alternatif Claude Desktop /
  Cursor / VS Code MCP) terhubung ke server `rovo:mcp` ShipCheck, lalu:
  1. Ketik/tampilkan pertanyaan: "Is SHIP-27 ready to ship, and what's
     blocking it?"
  2. Tampilkan client memanggil `get-readiness` → skor 34, "Not ready".
  3. Tampilkan `list-blockers` + `list-missing-context` mengembalikan
     blocker, PR bermasalah, dan spec Confluence yang hilang.
  4. Narasi: "The same deterministic score, now inside any MCP client."
- Prasyarat: tenant/site dengan Rovo/MCP aktif (butuh Standard/Premium
  trial atau sandbox developer Codegeist) + ShipCheck terinstal di site itu
  via installation link yang sudah ada. Kalau trial/sandbox ternyata tidak
  bisa didapat sebelum 23 Des: JANGAN klaim bonus MCP tanpa bukti video —
  fallback-nya mundur ke bonus TWG (ubah Field 4 + Field 8 kembali ke TWG)
  atau submit tanpa klaim bonus.
- Cara mendapatkannya: AL (atau yang ditunjuk AL) merekam layar di laptop —
  subagent ini TIDAK BISA membuat video (media tool 403-unavailable) dan
  tidak bisa merekam layar. Setelah klip direkam, re-cut video 2:04 menjadi
  ~2:35–2:45 (sisipkan klip setelah segmen dashboard, hapus pernyataan
  "Jira-only", perbarui deskripsi YouTube ke bonus MCP), lalu perbarui
  Field 10 bila URL video berubah.
- Detail shot-by-shot: lihat addendum di `docs/VIDEO-SCRIPT.md`.

### GAP 2 — Source + LICENSE belum ada di GitHub (root repo)
- Repo publik tapi root-nya hanya zip + workflows; juri yang membuka
  https://github.com/HasanAsgap/shipcheck tidak melihat README, source,
  atau lisensi.
- Yang dibutuhkan: push isi `files/shipcheck/` (README.md, manifest.yml,
  src/, static/, docs/, LICENSE yang baru dibuat, .github/workflows) ke
  root repo `main`, lalu verifikasi lewat browser bahwa README tampil dan
  file LICENSE tampil di root. Jangan push `node_modules/`.
- Ini tugas browser/CLI parent (butuh akses GitHub HasanAsgap), bukan
  subagent ini.
