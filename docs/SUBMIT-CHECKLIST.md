# ShipCheck — Checklist submit Devpost Codegeist 2026

> JANGAN submit sebelum GAP 1 + GAP 2 di `docs/DEVPOST-FINAL.md` beres
> (atau diputuskan fallback TWG). Deadline: 23 Des 2026 03:00 WIB.
> Target internal: 18 Des 2026. Akun: Devpost `hasan-asgap`
> (aldyfitry67@gmail.com), nama HASAN ASGAP. Jangan pakai Google login —
> login Devpost dengan mengetik email dulu, lalu kode OTP dari email.

## A. Sebelum buka Devpost (butuh AL / akses laptop + akun)

- [ ] **A1 — Rekam klip live MCP 25–35 detik** (GAP 1, paling penting).
      Siapkan site/trial dengan Rovo/MCP aktif (Standard/Premium trial atau
      sandbox developer Codegeist), instal ShipCheck dari installation link.
      Rekam layar (1920x1080): MCP Inspector / Claude Desktop / Cursor /
      VS Code MCP → tanya "Is SHIP-27 ready to ship, and what's blocking
      it?" → `get-readiness` = 34 Not ready → `list-blockers` +
      `list-missing-context` tampil. Shot-by-shot: addendum MCP di
      `docs/VIDEO-SCRIPT.md`.
- [ ] **A2 — Re-cut video demo** 2:04 → ~2:35–2:45 (<5:00, tetap publik).
      Sisipkan klip MCP, hapus pernyataan "Jira-only", perbarui deskripsi
      YouTube: bonus menjadi "Best app with Atlassian MCP" (hapus kalimat
      "Best Teamwork Graph integration"). Catat URL final video — bila
      URL berubah, perbarui Field 10 di `DEVPOST-FINAL.md`.
- [ ] **A3 — Push source ke GitHub** (GAP 2). Push isi
      `files/shipcheck/` (README.md, manifest.yml, src/, static/, docs/,
      LICENSE, .github/workflows) ke root repo
      https://github.com/HasanAsgap/shipcheck branch `main`.
      JANGAN push `node_modules/`. Verifikasi lewat browser: README tampil
      di halaman repo, file LICENSE tampil di root, repo tetap Public.
- [ ] **A4 — Tes installation link lewat browser** (login Atlassian
      aldyfitry67@gmail.com). Buka installation link dari
      `DEVPOST-FINAL.md` Field 11, pastikan halaman install ShipCheck
      terbuka (bukan error). Bila link kedaluwarsa, buat link baru dari
      developer console (Distribution → Sharing → Jira) dan perbarui
      Field 11 + Field 7.
- [ ] **A5 — Tes cepat panel di site demo** (opsional tapi disarankan):
      buka https://aldyfitry67.atlassian.net, epic SHIP-12 (≈86 Ready)
      dan SHIP-27 (≈34 Not ready) — panel ShipCheck tampil dengan skor
      dan checklist.

## B. Isi form Devpost (parent, di browser — codegeist2026.devpost.com)

- [ ] **B1 — Login Devpost** sebagai `hasan-asgap`
      (aldyfitry67@gmail.com). Ketik email dulu, lalu OTP dari email.
      JANGAN "Log in with Google". JANGAN pakai akun masaldie71@gmail.com.
- [ ] **B2 — Buka "Enter a Submission"** Codegeist 2026. Pastikan
      registrasi hackathon atas nama hasan-asgap sudah ada ("Thanks for
      registering!" — terdaftar 26 Nov).
- [ ] **B3 — Title:** `ShipCheck — Release Confidence for Jira`
- [ ] **B4 — Tagline:** paste dari `DEVPOST-FINAL.md` Field 2.
- [ ] **B5 — Category:** pilih `Apps for Software Teams`.
- [ ] **B6 — Bonus Prize:** centang `Best app with Atlassian MCP`
      (SATU bonus saja; jangan centang TWG).
- [ ] **B7 — Description:** paste Field 5.
- [ ] **B8 — How it meets the technology requirement:** paste Field 6.
- [ ] **B9 — Testing instructions:** paste Field 7 (Path A + Path B).
- [ ] **B10 — Bonus write-up (MCP):** paste Field 8 ke kolom write-up
      bonus yang sesuai. Bila form tidak punya kolom write-up bonus
      terpisah, gabungkan Field 8 ke akhir Description.
- [ ] **B11 — How it was built:** paste Field 9.
- [ ] **B12 — Video:** tempel URL YouTube final (Field 10; pastikan sama
      dengan video re-cut A2, publik, <5 menit).
- [ ] **B13 — Installation link:** tempel link dari Field 11 (yang sudah
      dites di A4).
- [ ] **B14 — Source code / repo link:** tempel
      https://github.com/HasanAsgap/shipcheck (yang sudah berisi source
      setelah A3).
- [ ] **B15 — Cek ulang nama:** di mana pun form meminta nama/tim,
      tulis `HASAN ASGAP`. Tidak ada nama ALDI FERDIANSYAH, FITHRIYAH,
      atau email masaldie71@gmail.com di submission ini.

## C. Submit + verifikasi

- [ ] **C1 — Save as draft dulu**, lalu buka preview submission dan baca
      semua field sekali lagi (cek link video + install bisa diklik).
- [ ] **C2 — Submit.** Catat: submission ID / URL submission Devpost +
      waktu submit (WIB). Simpan bukti screenshot halaman konfirmasi.
- [ ] **C3 — Verifikasi pasca-submit:** buka halaman submission publik
      (logout / mode incognito bila bisa) — video tampil dan bisa diputar,
      repo link tampil, installation link tampil.
- [ ] **C4 — Lapor ke AL:** submission ID + link Devpost + konfirmasi
      semua field. Ingatkan: submission masih bisa diedit sampai
      23 Des 03:00 WIB; setelah itu tidak bisa diubah.

## Fallback (hanya bila GAP 1 gagal total)

- [ ] **F1 — Bila tenant Rovo/MCP tidak bisa didapat sebelum 23 Des:**
      JANGAN klaim bonus MCP tanpa bukti video. Ubah Field 4 → `Best apps
      with Teamwork Graph integration`, ganti Field 8 dengan write-up TWG
      (dari `DEVPOST-DRAFT.md` lama: TWG menyumbang sinyal assignee
      overload + konteks komentar/linked goals), dan submit dengan video
      2:04 yang sudah ada (perbarui deskripsi YouTube bila perlu).
      Keputusan fallback ini harus diputuskan AL, bukan diam-diam.
