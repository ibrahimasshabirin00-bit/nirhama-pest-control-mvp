# Nirhama Digital — Pest Control Survey Booking & Treatment Report MVP

**Nirhama Digital** adalah *Minimum Viable Product (MVP)* berbasis web untuk layanan pengendalian hama (*pest control*) yang menggantikan alur pemesanan manual berbasis WhatsApp menjadi **Self-Service Survey Booking** serta menyediakan **Portal Lacak Status & Laporan Treatment Digital** terintegrasi dengan Google Sheets.

## Live Demo & Dokumentasi
* **Live MVP URL:** `https://<username-github-anda>.github.io/nirhama-pest-control-mvp/` *(perbarui setelah aktifkan GitHub Pages)*
* **PRD & Deck Presentasi:** `[Tautan PRD / Deck Anda]`
* **Log Validasi AI:** Lihat [`docs/ai-prompt-validation-log.md`](docs/ai-prompt-validation-log.md)

## Fitur Utama MVP v1.0
1. **Interactive Price Range Estimator:** Menghitung kisaran biaya awal secara *real-time* berdasarkan tipe properti (B2B/B2C), luas bangunan ($m^2$), jenis hama, dan skema paket (*One Time* vs *Contract Monthly*).
2. **Self-Service Survey Booking Form:** Mengumpulkan data properti, jenis hama, jadwal survei, dan preferensi pembayaran (*Pasca-Kontrak* vs *Pasca-Treatment*) dengan validasi *business rule* otomatis, langsung tersimpan ke Google Sheets dan menghasilkan **Order ID** unik (`NRH-YYMM-XXXX`).
3. **Portal Cek Status & Laporan Treatment Digital:** Klien cukup memasukkan `Order ID + 4 Digit Terakhir No. HP` untuk memantau progres 5 tahap layanan serta membuka/mengunduh PDF **Laporan Survei** dan **Laporan Treatment**.
4. **Dual-Mode Architecture:** Dapat dijalankan langsung secara lokal (*Mode Demo Lokal*) untuk pengujian, lalu dihubungkan ke **Google Sheets** cukup dengan menempelkan 1 URL Apps Script.

## Struktur Repository
```text
nirhama-pest-control-mvp/
├── index.html                        # Halaman utama Landing Page, Form Booking & Portal Laporan
├── assets/
│   └── js/
│       └── app.js                    # Logika kalkulator, validasi form, integrasi Apps Script & Mode Demo
├── apps-script/
│   └── Code.gs                       # Backend Serverless Google Apps Script (doPost, doGet, auto-setup)
├── docs/
│   └── ai-prompt-validation-log.md   # Dokumentasi iterasi prompting & perbaikan bug manual
└── README.md                         # Panduan proyek & deployment
```

## Cara Setup & Integrasi ke Google Sheets (5 Menit)
1. Buat **Google Sheets** baru dengan nama `Nirhama Digital MVP Database`.
2. Klik menu **Extensions > Apps Script**.
3. Hapus isi default, lalu salin seluruh kode dari `apps-script/Code.gs` ke editor Apps Script dan simpan (**Ctrl+S**).
4. Pada dropdown fungsi di atas editor, pilih **`setupNirhamaDatabase`** lalu klik **Run** (berikan izin akses saat diminta). Ini akan otomatis membuat tab `Master_Orders` (lengkap dengan dropdown status & 2 data sampel) serta tab `Dashboard_Metrics`.
5. Klik **Deploy > New deployment**:
   * Select type: **Web app**
   * Execute as: **Me**
   * Who has access: **Anyone**
6. Salin **Web App URL** yang muncul.
7. Buka `assets/js/app.js`, tempel URL tersebut ke baris:
   ```javascript
   const SCRIPT_URL = 'https://script.google.com/macros/s/PASTE_URL_ANDA_DISINI/exec';
   ```
8. Untuk mengunggah Laporan Treatment asli bagi klien, unggah file PDF ke Google Drive (set akses *Anyone with the link can view*), lalu tempel link PDF ke kolom `Link_Laporan_Treatment` pada baris Order terkait di Google Sheets dan ubah `Status_Order` menjadi `REPORT_PUBLISHED_CLOSED`.

## Cara Deploy Gratis ke GitHub Pages
1. Buat repository publik baru di GitHub bernama `nirhama-pest-control-mvp`.
2. Upload seluruh file proyek ini (atau `git push`).
3. Masuk ke **Settings > Pages** pada repository GitHub Anda.
4. Pada *Build and deployment > Source*, pilih **Deploy from a branch**, pilih branch `main` dan folder `/ (root)`, lalu klik **Save**.
5. Tunggu 1–2 menit; link live MVP Anda siap digunakan untuk **Live Demo**.
