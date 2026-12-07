# ShipCheck — demo video script (target 3:45, hard limit <5:00)

> STATUS 7 Des 2026: file ini adalah naskah syuting ORIGINAL v1 (3:45) +
> addenda re-cut. Video SAAT INI adalah v10 (2:24, Public
> https://youtu.be/f0OnC0LuEn8) — re-cut dari v9 (3:09,
> https://youtu.be/Far7POpOAdc, tetap Public), klip MCP + panel live
> SHIP-1 49 yang sama — lihat "Video v9 outline" di README.md.
> v5 (~2:57, file lokal files/shipcheck-demo-recut-v5.mp4, sha256 di
> docs/DEVPOST-FINAL.md Field 10) adalah versi lama.
> v4 (3:15, Unlisted https://youtu.be/MadgTqi0WCE) adalah versi sebelumnya.
> STATUS 8 Des 2026 (fix round 13): v11-rev (102,57 dtk,
> files/shipcheck-demo-v11-rev.mp4, sha256 142c8b8a…) BELUM di-upload —
> end card-nya mem-pin v8.4.0 / 353/353 / 7 MCP tools, BASI terhadap
> live v8.5.0 / 420/420 / 8 tools — perlu re-cut end card SEBELUM
> upload. v10 tetap video Public yang jadi submission link (Field 10
> DEVPOST-FINAL); v10 sendiri mem-pin v8.3.0 / 351/351 / 7 tools +
> footage cut SBOX-1 era-89 — lihat era note di Field 10.
> Dua baris narasi v1 sudah DIPERBAIKI di re-cut v2/v3: "three tools"
> → "four tools", dan bonus penutup "Best Teamwork Graph integration" →
> "Best app with Atlassian MCP". Jangan kutip naskah v1 sebagai isi video
> saat ini.

Public YouTube video for the Codegeist 2026 submission. Narration is in English
(judges + submission materials are English). AL records the screen and posts it
to his own YouTube channel; this script is the shot list — follow it in order.

Recording setup: 1920x1080 screen capture, Jira site https://aldyfitry67.atlassian.net,
project SHIP with the two demo epics from docs/DEMO-SEED.md (or the panel's
"View demo data" mode if the live site is empty — say so on camera if so).
Zoom the browser to 110% so the gauge and checklist are readable on video.
No background music needed; clean narration only.

## 0:00–0:15 — The problem

ON SCREEN: A Jira epic open (SHIP-27), 12 child issues, no clear answer.
SAY: "Every release, the same meeting. Twelve open tickets, a due date, and one
question nobody can answer from the screen: is this epic actually ready to ship?"

## 0:15–0:45 — SHIP-12: Ready (86)

ON SCREEN: Open SHIP-12 "Checkout revamp". The ShipCheck panel shows the gauge:
86, Ready.
SAY: "ShipCheck puts the answer on the epic itself. Checkout revamp scores 86 —
Ready. One number, and a checklist of exactly what is still missing."
ON SCREEN: Click the single finding (unapproved pull request, minus 8).
SAY: "One item left: a pull request without an approval. Click it and you go
straight to the evidence."

## 0:45–1:30 — SHIP-27: Not ready (34)

ON SCREEN: Open SHIP-27 "Billing migration". Gauge: 34, Not ready.
SAY: "Same project, same data model, opposite answer. Billing migration scores
34 — Not ready."
ON SCREEN: Walk the findings top to bottom, pausing on each.
SAY: "One open blocker, a payment sandbox that is down. Six of twelve child
issues still open. The due date already passed. No decision page in Confluence,
and no test evidence at all. Nothing here is a guess — every finding names its
evidence and the next action."

## 1:30–2:05 — Project dashboard

ON SCREEN: Open the ShipCheck project page. Epics ranked by score, lowest first;
SHIP-27 at the top.
SAY: "At project level the same scores become a ranking. The riskiest epic is
always on top, so the release meeting starts with the work that needs attention
instead of a status round."

## 2:05–2:45 — Rovo agent

ON SCREEN: Rovo Chat. Type: "Is SHIP-27 ready to ship?"
SAY: "The same score answers in chat. Ask the ShipCheck agent —"
ON SCREEN: The agent answers 34 / Not ready with the top blockers.
SAY: "— and it answers from the same data: 34, Not ready, with the blockers
listed. Then ask: 'What is blocking SHIP-12?'"
ON SCREEN: Ask it; the agent lists the single unapproved PR.
SAY: "One item. That is the whole release conversation, in two questions."

## 2:45–3:20 — How it works

ON SCREEN: Quick diagram or the README architecture section (no code on screen
longer than a glance). Show the panel's source line: "Teamwork Graph + Jira".
SAY: "Under the hood, ShipCheck reads Atlassian's Teamwork Graph — work, people,
decisions and outcomes, connected — plus Jira for issues, pull requests and
pages. The scoring is a plain, published formula: start at 100, deduct for each
risk, every deduction capped. And if Teamwork Graph is unavailable, the panel
still renders from Jira data alone and says so — 'Jira only'. The same four
tools are also exposed over MCP, so external agents can ask the same questions."

## 3:20–3:45 — Close

ON SCREEN: Back on SHIP-12, gauge 86. Overlay the installation link.
SAY: "ShipCheck — Release Confidence for Jira. Know in one glance whether an
epic is ready to ship, and exactly what is still missing. Install it from the
link below. Built for Codegeist 2026 — Apps for Software Teams, Best app with
Atlassian MCP."
ON SCREEN: End card: "ShipCheck · Codegeist 2026 · Installation link in the
description".

## If the live site is empty (fallback)

Use the panel's "View demo data" button — it renders SHIP-12 (86) and SHIP-27
(34) from bundled fixtures with a "DEMO DATA — sample epics, not your Jira"
banner, computed by the same scoring engine. On camera say: "This is the demo
mode — the same engine, on sample data." Do not hide the banner; judges must
see it is labelled sample data.

## If Rovo / Teamwork Graph is unavailable on the free dev site

Say on camera at 2:05: "Rovo and Teamwork Graph need a paid plan, so on this
free site the panel runs in Jira-only mode — same scores, same checklist." Then
show the Rovo part from a Standard/Premium trial site instead, or cut the Rovo
section and end at ~3:05. Do not fake a Rovo answer.

---

## Addendum — MCP re-cut (25–35s live MCP clip)

Bonus target is **Best app with Atlassian MCP** (replacing Teamwork Graph).
The current public video (`https://www.youtube.com/watch?v=mAbREqXRxfk`, 2:04)
is Jira-only and has no MCP clip. Record the 25–35s live MCP clip below and
re-cut the video to ~2:35–2:45 before submitting.

### ✅ RE-CUT v2 EXECUTED 3 Dec 2026 (file: shipcheck-demo-recut-v2.mp4, ~2:43)

- Narration fully re-recorded, ONE voice (Helio), corrected text — see "Re-cut v2
  narration" below. Fixes: seg3 "Two things left" (matches the 2 findings on
  screen, no fake "Click it"), seg7 "four tools" + hard-gate sentence, NO
  "Jira-only" anywhere (title card, how-it-works card footer, and narration all
  fixed), seg8 bonus "Best app with Atlassian MCP", seg2 demo-mode disclosure.
- Live MCP clip (31s) inserted after the dashboard scene, rendered from the
  VERIFIED live output `hidden_files/mcp-live-output-SHIP-1.json` (2026-12-03
  11:19 UTC): get-readiness SHIP-1 = 39 Not ready + critical-blocker gate
  (SHIP-5), simulate-what-if pre-link baseline (+15), closing on the LIVE DATA panel
  still (SHIP-1, 39/100, red NO-GO banner, deep link to SHIP-5).
- NOT uploaded to YouTube and NOT submitted to Devpost — parent decides after
  re-judge 90+. Verification report: `hidden_files/VIDEO-RECUT-20261203.md`.
- Still missing (needs parent browser capture): real Jira-chrome footage of the
  live panel + an actual deep-link click on SHIP-5. The v2 clip proves the MCP
  chain with real tool output; the panel still is a faithful rendering of that
  same verified JSON in the app's own visual language, labelled LIVE DATA.

### ✅ RE-CUT v3 EXECUTED 3 Des 2026 (file: shipcheck-demo-recut-v3.mp4, ~2:45)

- Penutup klip MCP (dulu 8 detik still render) kini 10 detik screenshot
  browser ASLI (full-page PDF, 3 Des 18:48–18:49 WIB, pasca-perbaikan deep
  link commit 3dd9103): panel ShipCheck live SHIP-1 (gauge 39/100, Not ready,
  banner NO-GO + link SHIP-5) → halaman SHIP-5 sesudah klik (Priority
  Highest). Klik deep link terverifikasi live 3/3 (banner, finding,
  "Open evidence") 3 Des 18:48 WIB. Caption bar + kotak highlight ditambahkan;
  konten Jira tidak diubah.
- Narasi seg-mcp direkam ulang (suara sama, Helio) + satu kalimat baru:
  "And in Jira, clicking SHIP-5 opens the blocker — live." (32,04 dtk).
  Semua perbaikan v2 dipertahankan. TIDAK di-upload ke YouTube, TIDAK
  disubmit ke Devpost — parent putuskan setelah re-judge 90+. Verifikasi:
  `hidden_files/VIDEO-RECUT-V3-20261203.md`.
- Kejujuran: kliknya ditunjukkan sebagai urutan still sebelum/sesudah, bukan
  rekaman gerakan kursor. Frame terminal MCP tetap render dari JSON live
  terverifikasi.

### Re-cut v2 narration (verbatim, as recorded)

- seg1 (title): "ShipCheck — Release Confidence for Jira."
- seg2 (problem): "Every release, the same meeting. Twelve open tickets, a due
  date, and one question nobody can answer from the screen: is this epic
  actually ready to ship? This is the demo mode — the same engine, on sample
  data."
- seg3 (SHIP-12, 86): "ShipCheck puts the answer on the epic itself. Checkout
  revamp scores 86 — Ready. One number, and a checklist of exactly what is
  still missing. Two things left: three of ten child issues still open, and one
  pull request without an approval."
- seg4 (SHIP-27, 34): "Same project, same data model, opposite answer. Billing
  migration scores 34 — Not ready. One open blocker, a payment sandbox that is
  down. Six of twelve child issues still open. The due date already passed. No
  decision page in Confluence, and no test evidence at all. Nothing here is a
  guess — every finding names its evidence and the next action."
- seg5 (dashboard): "At project level the same scores become a ranking. The
  riskiest epic is always on top, so the release meeting starts with the work
  that needs attention instead of a status round."
- seg-mcp (live MCP clip, 31s v2 / 33s v3): "ShipCheck exposes the same engine over
  Atlassian MCP — four tools, no mocks. Here it is, live: get-readiness on
  SHIP-1 returns 39 — Not ready — with the hard gate firing on one critical
  blocker: SHIP-5, the payment sandbox that's down. And the what-if: resolve
  SHIP-5, and the score rises to 54, At risk, with the gate cleared. The same
  deterministic score, now inside any MCP client."
  v3 menambahkan kalimat penutup (32,04 dtk): "And in Jira, clicking SHIP-5
  opens the blocker — live."
- seg6 (Rovo): "The same score answers in chat. Ask the ShipCheck agent — and
  it answers from the same data: 34, Not ready, with the blockers listed. Then
  ask: what is blocking SHIP-12? It names the one unapproved pull request.
  That is the whole release conversation, in two questions."
- seg7 (how it works): "Under the hood, ShipCheck reads Jira for issues, pull
  requests and pages, plus Atlassian's Teamwork Graph — work, people,
  decisions and outcomes, connected. The scoring is a plain, published formula:
  start at 100, deduct for each risk, every deduction capped. And when a
  critical blocker is open, a hard gate fires: the release is Not ready,
  whatever the score. The same four tools are also exposed over MCP, so
  external agents can ask the same questions."
- seg8 (close): "ShipCheck — Release Confidence for Jira. Know in one glance
  whether an epic is ready to ship, and exactly what is still missing. Install
  it from the link below. Built for Codegeist 2026 — Apps for Software Teams,
  Best app with Atlassian MCP."

### Prerequisites (original plan, for reference)
- A Jira site / trial with **Rovo and MCP enabled** (Standard/Premium trial or
  Codegeist developer sandbox).
- **ShipCheck installed** on that site via the installation link (with the demo
  project / `SHIP-27` available).
- A **real MCP client** connected to ShipCheck's `rovo:mcp` server
  (`shipcheck-mcp`): **MCP Inspector** (easiest — free, no paid login), or
  alternatively **Claude Desktop**, **Cursor**, or **VS Code MCP**.
- Recording setup: 1920x1080 screen capture, zoomed so the prompt and JSON/tool
  output are clearly readable. Do not fake or mock tool responses.

### Shot-by-shot live MCP clip (25–35 seconds)

- **0:00–0:07 — Connect & ask the question**
  ON SCREEN: MCP client (MCP Inspector, or Claude Desktop / Cursor / VS Code MCP)
  connected to ShipCheck's `rovo:mcp` server (`shipcheck-mcp`). Show the
  question: `"Is SHIP-27 ready to ship, and what's blocking it?"` (type/send it
  in chat, or show the prompt beside the connected `shipcheck-mcp` tool list in
  MCP Inspector).
  SAY: "ShipCheck exposes its release-readiness engine over Atlassian MCP, so
  any MCP client can ask: is SHIP-27 ready to ship, and what's blocking it?"

- **0:07–0:17 — Call `get-readiness`**
  ON SCREEN: Run `get-readiness` with `{"issueKey": "SHIP-27"}`. Pause clearly
  on the response showing `"score": 34`, `"band": "Not ready"`, and
  `topFindings`.
  SAY: "First, get-readiness returns 34 — Not ready — with the top findings
  straight from the engine."

- **0:17–0:27 — Call `list-blockers` and `list-missing-context`**
  ON SCREEN: Run `list-blockers` (`{"issueKey": "SHIP-27"}`) to show the open
  blocker (payment sandbox down), then run `list-missing-context`
  (`{"issueKey": "SHIP-27"}`) to show the unapproved/failing PRs, missing
  Confluence decision page, and missing test evidence — each with its next
  action and link.
  SAY: "Next, list-blockers surfaces the open blocker, and list-missing-context
  returns the failing PRs, missing Confluence decision page, and missing test
  evidence."

- **0:27–0:32 — Close**
  ON SCREEN: Hold briefly on the tool output showing score 34 (matching the
  Jira panel).
  SAY: "The same deterministic score, now inside any MCP client."

### Re-cut instructions (2:04 → ~2:35–2:45)
1. Start from the existing 2:04 public video (`https://www.youtube.com/watch?v=mAbREqXRxfk`).
2. **Insert** the 25–35s live MCP clip immediately **after the project dashboard
   segment**.
3. **Remove** the `"Jira-only"` statement (and any bonus mention of Teamwork
   Graph, if present).
4. Export at ~2:35–2:45 (well under the 5:00 hard limit) and publish publicly on
   YouTube.
5. **Update the YouTube description**: change the bonus line to
   **Best app with Atlassian MCP** (remove "Best Teamwork Graph integration").
   If re-uploading creates a new URL, update Field 10 in `docs/DEVPOST-FINAL.md`.

---

## Addendum — re-cut v3 (2:45, 3 Des 2026)

Video saat ini: files/shipcheck-demo-recut-v3.mp4 (2:45, 1920x1080, 13,3 MB,
sha256 d1acd592e01e1bff828bbf8eca868a3a5a00603580afaa295bcd7e7098bcbc69),
di-upload Unlisted ke https://www.youtube.com/watch?v=9QSVf3YrdCY untuk
re-judge (Codegeist 2026). Segmen (narasi satu suara, Helio):

- 0:00–0:03 title card ("Best app with Atlassian MCP").
- 0:03–0:17 the problem (mode demo diungkapkan lisan).
- 0:17–0:33 SHIP-12: 86 Ready (demo data).
- 0:33–0:56 SHIP-27: 34 Not ready (demo data) + red NO-GO gate banner.
- 0:56–1:05 project dashboard (epics ranked lowest-first).
- 1:05–1:38 LIVE MCP clip, 33 s: 4 tool MCP pada SHIP-1 live — get-readiness
  39 Not ready + gate SHIP-5, simulate-what-if pre-link baseline (+15); penutup klip
  adalah SCREENSHOT BROWSER ASLI (panel live SHIP-1 → halaman SHIP-5
  sesudah klik tautan SHIP-5). Beda dari addendum MCP di atas: klip memakai
  SHIP-1 live (39), bukan SHIP-27 demo (34).
- 1:38–1:58 Rovo chat: "Is SHIP-1 ready to ship?"
- 1:58–2:29 how it works (Teamwork Graph + Jira REST, Jira-only fallback).
- 2:29–2:45 end card: install link + "Apps for Software Teams, Best app
  with Atlassian MCP".

Perbaikan dari temuan juri ronde 1: "three tools" → "four tools"; bonus
"Best app with Atlassian MCP" di semua tempat (bukan Teamwork Graph);
kontradiksi 00:25–00:30 diperbaiki ("Click it" dihapus); mode demo
diungkapkan lisan.

Catatan kejujuran: frame terminal MCP adalah RENDER dari JSON live yang
terverifikasi (bukan rekaman layar terminal); klik deep link ditunjukkan
sebagai still sebelum/sesudah (bukan gerakan kursor), didukung verifikasi
browser live 3/3. Rekaman layar bergerak disiapkan untuk v4 (lihat
hidden_files/VIDEO-V4-SHOTLIST.md di goal workspace).

---

## Addendum — re-cut v5 (2:57, CURRENT video, 4 Des 2026)

Video saat ini: files/shipcheck-demo-recut-v5.mp4 (2:57 / 176,50 dtk,
1920x1080, 13,7 MB, sha256
af0b747f8da90af2b70d9ef7e001e7265a0e086b5cc716475202e5467ae63eee).
BELUM di-upload ke YouTube — parent yang upload + jadikan Public +
ganti Field 10 di docs/DEVPOST-FINAL.md (saat ini masih URL v4).
Build: `~/workspace/video-build/shipcheck/recut/build-recut-v5.py`;
frame terminal: `recut/v5/build-frames` via `/tmp/render-mcp-v5.py`
(pyte screen-buffer snapshots); narasi baru: `recut/narration/seg-mcp-v5.mp3`
(43,92 dtk) + `recut/narration/seg-how-v5.mp3` (32,64 dtk), suara Helio
(avocado_v2:MAI_03, sama seperti v3/v4). Segmen lain memakai narasi v4
(seg2/seg3/seg4/seg5/seg6/seg8).

Segmen (13 adegan, total 176,50 dtk):

- 0:00–0:14 — The problem (SHIP-27 demo epic, seg2, demo mode diungkapkan
  lisan).
- 0:14–1:00 — **Live MCP clip, 46 detik, REKAMAN sesi terminal nyata**
  (pty 120x30, `node /tmp/mcp-demo-v5.mjs`, 4 Des 2026, 14,0 dtk, exit 0;
  frame mcp5-a/b/c/d adalah snapshot screen buffer terminal pada
  t=3,8/7,3/11,1/14,05 dtk — teks + tata letak verbatim dari terminal,
  warna ditambahkan renderer): connect + 4 tools, get-readiness SHIP-1
  49 Not ready + gate SHIP-5 + `identity: user`, list-blockers full
  contract (key/summary/status/priority/real URL), simulate-what-if
  49 → 64 (+15, gate cleared); penutup klip screenshot browser ASLI
  (panel SHIP-1 49 + banner NO-GO → what-if 49 → 64, "Hard gate clears").
- 1:00–1:15 — SHIP-12: 86 Ready (demo data, seg3).
- 1:15–1:39 — SHIP-27: 34 Not ready (demo data, seg4) + red NO-GO gate banner.
- 1:39–1:48 — Project dashboard (seg5).
- 1:48–2:08 — Rovo chat: "Is SHIP-1 ready to ship?" (seg6).
- 2:08–2:41 — How it works (seg-how-v5): asUser reads, admin-gated
  settings, ship-gate validator (warn default, block on request, fail-open).
- 2:41–2:57 — End card (seg8).

Perubahan vs v4:

- **Head-to-head 33 detik DIPOTONG TOTAL** — video tidak lagi menyerang
  kompetitor. Klaim "dokumen Gatekeeper saling bertentangan" juga HILANG
  dari video: dicek ulang 4 Des 2026, README Gatekeeper saat ini TIDAK
  memuat frasa "not one request has ever executed" dan LIMITS.md TIDAK
  ADA di repo — klaim itu tidak terverifikasi dan tidak diulang di mana
  pun. Analisis dmholr/Spec-to-Code TETAP ada di dokumen riset (klaim
  juri "tidak ditemukan" adalah keterbatasan indeks pencarian, bukan
  bukti tidak ada — keduanya diverifikasi dari kode GitHub).
- **Klip terminal MCP kini rekaman nyata**, bukan render JSON (temuan
  juri ronde 7). Bukti: `docs/evidence/mcp-live-output-SHIP-1-round8.json`
  (full JSON) + `docs/evidence/mcp-terminal-session-round8.txt`
  (transkrip verbatim sesi yang direkam).
- **Segmen fixture dipindah setelah demo live** (dulu 0:33–1:35 di v4).

Narasi baru v5 (verbatim, as recorded):

- seg-mcp-v5 (43,92 dtk): "ShipCheck exposes the same engine over
  Atlassian MCP — four tools, no mocks. Here it is, recorded live:
  get-readiness on SHIP-1 returns 49 — Not ready — with the hard gate
  firing on one critical blocker: SHIP-5, the payment sandbox that's
  down. The read is permission-filtered: it runs as you, not as the app.
  Next, list-blockers returns the full contract — key, summary, status,
  priority, and a real link to SHIP-5. Then the what-if: resolve SHIP-5,
  and the score rises to 64, At risk, with the gate cleared. The same
  deterministic score, now inside any MCP client — and in Jira, the panel
  shows the same 49, live."
- seg-how-v5 (32,64 dtk): "Under the hood, ShipCheck reads Jira for
  issues, pull requests and pages, plus Atlassian's Teamwork Graph —
  work, people, decisions and outcomes, connected. Reads run as you, so
  the panel only shows what you are allowed to see — and settings changes
  need a project admin. When a critical blocker is open, a workflow
  validator can stop the move to Done — or just warn — and it fails open,
  so a bad day never blocks a release. The scoring is a plain, published
  formula: start at 100, deduct for each risk, every deduction capped."

Kejujuran produksi v5:

- Frame terminal MCP adalah SNAPSHOT screen buffer dari sesi pty nyata
  (bukan render JSON, bukan rekaman layar bergerak): hold tiap frame
  (6/12/10/8 dtk) adalah pilihan edit, isinya verbatim dari terminal.
  Sesi direkam 4 Des 2026, 14,0 dtk, exit 0; transkrip verbatim ada di
  `docs/evidence/mcp-terminal-session-round8.txt`.
- Stills panel penutup klip adalah tangkapan browser ASLI 3 Des 2026
  (verifikasi ronde 6): skor 49, gate SHIP-5, dan 4 temuan identik dengan
  live saat ini; hanya baris footnote note yang mendahului teks note
  saat ini ("1 PR(s) read live from the GitHub API." — ditampilkan
  verbatim di klip terminal detik sebelumnya). Bila parent bisa
  re-capture panel pasca-deploy, stills bisa diganti tanpa mengubah
  narasi (build script siap).

Verifikasi (4 Des 2026):

- ffprobe: durasi 176,50 dtk (< 5:00 ✓), 1920x1080, h264 + aac.
- 9 frame diekstrak + DILIHAT: t=5 (problem), t=20 (mcp5-a connect),
  t=40 (mcp5-c list-blockers full contract), t=55 (live panel 49),
  t=70 (SHIP-12 86), t=90 (SHIP-27 34), t=115 (dashboard), t=140
  (how-it-works), t=165 (end card). Semua benar. Frame tersimpan di
  `recut/v5/verify/t*.png`.
- Audio volumedetect: mean −28,0 dB, max −2,5 dB (tidak senyap, tidak
  clipping).
- Narasi vs adegan: seg-mcp-v5 43,92 dtk ≤ klip 46 dtk; seg-how-v5
  32,64 dtk ≤ 33 dtk; seg2 13,75 ≤ 14,3 dtk; seg3 14,57 ≤ 15,1 dtk;
  seg4 22,92 ≤ 23,4 dtk; seg5 8,95 ≤ 9,5 dtk; seg6 18,65 ≤ 19,2 dtk;
  seg8 15,43 ≤ 16,0 dtk (tidak ada narasi yang terpotong `-shortest`).
