# Pindah ke Cloudflare (GRATIS) — Langkah demi Langkah

InfinityFree suspend? Semua bisa pindah ke Cloudflare versi **gratis**, tanpa kartu
kredit, tanpa iklan, dengan batas pemakaian yang **jelas dalam angka** (bukan aturan
samar yang tiba-tiba suspend). Yang berubah hanya "mesin hostingnya":

| Dulu (InfinityFree) | Sekarang (Cloudflare) |
|---|---|
| Hosting PHP + MySQL | Cloudflare **Pages** (statis) + **Pages Functions** (pengganti PHP) |
| `api.php` (PHP) | `functions/[[path]].js` (JavaScript) — **sudah saya buat & uji 18/18** |
| Database MySQL | **D1** (SQLite di server Cloudflare) — tabel dibuat otomatis |
| URL dari InfinityFree | URL gratis `https://pam-sindu.pages.dev` |

`index.html` **tidak diubah sama sekali** — function-nya meniru api.php persis
(url fetch, password import, format respons, aturan ganti-per-periode).

---

## Langkah (± 10 menit, sekali saja)

### 1. Daftar Cloudflare (gratis)
Buka https://dash.cloudflare.com/sign-up → isi email + password → verifikasi email.
Tidak ada kartu kredit, tidak ada paket wajib.

### 2. Buat Pages dari GitHub
1. Kiri pilih **Workers & Pages** → tombol **Create** → tab **Pages** →
   **Connect to Git**.
2. Pilih **GitHub** → login/authorize → pilih repo **anztdree/pam-sindu** →
   **Begin setup** dengan isi:

   | Kolom | Isi |
   |---|---|
   | Project name | `pam-sindu` (URL jadi `https://pam-sindu.pages.dev`) |
   | Production branch | `main` |
   | Framework preset | `None` |
   | Build command | `cp website/index.html cf-site/index.html && rm -f cf-site/README.md` |
   | Build output directory | `cf-site` |

3. **Save and Deploy** → tunggu ± 1 menit.

### 3. Buat database D1
1. Kiri pilih **Storage & Databases** → **D1 SQL Database** → **Create Database**.
2. Name: `pam-sindu-db` · Location: **Southeast Asia (Singapura)** → Create.

### 4. Ikat database ke website
1. **Workers & Pages** → klik project **pam-sindu** → **Settings** → **Bindings** →
   **Add binding**.
2. Pilih **D1 database** → **Variable name**: `DB` (harus tepat dua huruf besar) →
   pilih `pam-sindu-db` → **Deploy** untuk menerapkan.

### 5. Cek
Buka `https://pam-sindu.pages.dev` → pojok kiri atas harus **Terhubung**
(data masih kosong — itu benar, karena database barunya masih sepi).

### 6. Isi data (migrasi dari InfinityFree)
Data sumbernya **file .sql backup dari APK Petugas** (tombol *Export Backup* di
aplikasi — bukan dari InfinityFree, karena InfinityFree sudah suspend):
1. Di HP: buka APK Petugas → **Export Backup (.sql)** → kirim/unduh file-nya
   ke laptop (WhatsApp/Telegram/Drive/USB).
2. Buka `https://pam-sindu.pages.dev` → tombol **IMPORT** → pilih file `.sql` →
   masukkan **password import** (yang sama seperti dulu).
3. Selesai — RT 08 dan RT 09 masuk sekaligus. Import ulang **aman** (per periode
   diganti, tidak dobel).

> Tidak perlu setup tabel manual — function otomatis membuat tabel RT 08 & RT 09
> saat pertama dipakai.

### 7. (Opsional) Domain sendiri
Punya domain sendiri (mis. beli di Cloudflare/Niagahoster)? Pages → project →
**Custom domains** → Add. Kalau tidak punya, tetap pakai `pam-sindu.pages.dev`
gratis selamanya.

---

## Batas versi GRATIS Cloudflare (cek Des 2026, docs resmi)

| Batas | Gratis | Pemakaian PAM Sindu (± 2 RT, ratusan pelanggan) |
|---|---|---|
| Request API | 100.000 / hari | puluhan–ratusan / hari ✅ |
| Baca baris (D1) | 5.000.000 / hari | ± ribuan / hari ✅ |
| Tulis baris (D1) | 100.000 / hari | ratusan / hari (saat import) ✅ |
| Ukuran database | 500 MB | < 2 MB ✅ |
| Bandwidth halaman | tanpa batas | — ✅ |

Kesimpulan: pemakaian Anda nyaris pasti di bawah 1% batas gratis. Kalau suatu hari
perlu lebih, paket paid-nya $5/bulan dengan batas yang juga terang — bukan sistem
suspend misterius seperti shared hosting gratisan.

## Kalau sudah jalan di Cloudflare

- Update website ke depan: ubah `website/index.html` → push ke GitHub → Cloudflare
  deploy ulang otomatis (± 30 detik). Tidak perlu upload FileZilla lagi.
- InfinityFree boleh ditinggal; tidak ada yang menaut ke sana lagi.
- Backup rutin tetap dari APK (Export .sql) — bisa disimpan rutin ke Google Drive.
