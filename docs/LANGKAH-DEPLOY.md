> MOVED 7 Des 2026 (fix ronde 11): file ini dipindah dari repo root ke
> `docs/` — isinya tidak diubah kecuali catatan ini. Angka di dalamnya sudah
> basi (era 12/12 tes); angka live ada di README.md.

# Deploy ShipCheck dari komputer sendiri

ShipCheck sudah jadi dan sudah dites (12/12 tes lolos, build frontend OK).
Yang belum bisa dilakukan dari sini: login Forge CLI, karena token API
tidak bisa dikirim lewat vault ke CLI. Solusinya: jalankan langkah
di bawah ini di komputermu sendiri. Token hanya diketik di komputermu,
jangan dikirim lewat chat atau ke siapa pun.

## Prasyarat

- Node.js 24 (unduh di https://nodejs.org, pilih versi 24 LTS).
- Token API Atlassian bernama `forge` (sudah ada di HP, dibuat 26 Nov 2026).

## Langkah

1. Cek Node terpasang:

```
node -v
npm -v
```

Harus tampil Node v24.x dan npm 10.x.

2. Clone repo lalu masuk ke foldernya:

```
git clone https://github.com/HasanAsgap/shipcheck.git
cd shipcheck
```

3. Pasang Forge CLI:

```
npm install -g @forge/cli@16
```

4. Pasang dependensi dan build frontend:

```
npm install
cd static/shipcheck
npm install
npm run build
cd ../..
```

5. Login Forge (ketik sendiri di terminal):

```
forge login
```

Ketik email `aldyfitry67@gmail.com`, lalu saat diminta token,
ketik token `forge` dari HP. Cek dengan:

```
forge whoami
```

Harus tampil nama Hasan Asgap.

6. Daftarkan aplikasi (mengisi app id asli ke manifest.yml):

```
forge register
```

7. Cek dan deploy:

```
forge lint
forge deploy -e production
```

`forge lint` harus 0 error sebelum deploy.

8. Ambil installation link: buka https://developer.atlassian.com/console,
buka aplikasi ShipCheck, menu Distribution, Sharing, pilih Jira,
salin link instalasinya.

9. Kirim link instalasi itu ke JIN. Setelah itu JIN lanjut: seed data
demo, video demo, dan submit Devpost sebelum 23 Des 2026 03:00 WIB.
