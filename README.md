# BeliIn — Multi-Seller Marketplace Platform

BeliIn adalah platform marketplace general-purpose multi-seller yang menghubungkan pembeli dan penjual dalam satu ekosistem terpadu dengan arsitektur decoupled (Laravel REST API Backend + React TypeScript Frontend) dan terintegrasi dengan layanan logistik internal AnterIn.

---

## 📁 Struktur Monorepo

```
BeliIn/
├── backend/            # Laravel 11 REST API (Modular Monolith)
│   ├── app/            # Domain logic (Auth, Catalog, Order, Payment, Shipping, dll.)
│   ├── database/       # Migrations & Seeders
│   ├── routes/api.php  # REST API endpoints
│   └── tests/          # Feature & Unit tests
├── frontend/           # Modern React + TypeScript + Vite + Tailwind CSS
│   ├── src/            # Storefront, Seller Portal, Cart, Checkout, & Order Tracking
│   └── public/         # Static assets
└── docs/               # Dokumentasi Teknis & Arsitektur
    ├── PRD.md          # Product Requirements Document
    ├── ERD.md          # Entity Relationship Diagram & Schema Rules
    ├── API-CONTRACT.md # Spesifikasi API Contract & Envelope Format
    ├── BACKEND-TASKS.md  # Task Board & History Komunikasi (untuk Backend)
    ├── FRONTEND-TASKS.md # Task Board & History Komunikasi (untuk Frontend)
    └── beliin_postman_collection.json # Koleksi Postman API
```

---

## 🌿 Branching Strategy & Aturan Git (Wajib)

- **`main`**: Branch produksi utama (Production / Stable Release).
- **`staging`**: Branch integrasi dan pre-production testing sebelum rilis ke `main`.
- **Wajib `git pull` sebelum mulai ngoding**: Selalu tarik perubahan terbaru (`git pull origin <branch>`) sebelum mulai menulis kode atau mengerjakan task.
- **Wajib `git pull` sebelum `git push`**: Selalu tarik perubahan terbaru (`git pull`) sebelum melakukan push agar terhindar dari konflik dan tidak menimpa pekerjaan tim lain.

Lihat panduan lengkap kolaborasi tim di [AGENTS.md](AGENTS.md).

---

## 🚀 Memulai Pengembangan

### 1. Backend (Laravel REST API)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve
```
Backend API berjalan di `http://localhost:8000` (API base: `http://localhost:8000/api/v1`).

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
Frontend berjalan di `http://localhost:5173`.

---

## 🎥 Video Presentasi Tugas Akhir

- **Link Video YouTube (Unlisted):** `[Tempelkan Link YouTube Presentasi Di Sini]`
- **Durasi:** Maksimal 40 menit (Panduan & naskah lengkap tersedia di [docs/SCRIPT-PRESENTASI-VIDEO.md](docs/SCRIPT-PRESENTASI-VIDEO.md)).
- **Laporan Tugas Akhir:** Tersedia di [docs/LAPORAN-TUGAS-AKHIR.md](docs/LAPORAN-TUGAS-AKHIR.md).

---

## 🛠️ Fitur Utama & Implementasi Laravel

- **Multi-Seller Cart & Split Checkout**: Pembeli dapat memesan dari berbagai toko dalam satu transaksi dengan snapshot harga, diskon aktif, promo voucher, dan ongkir terisolasi per toko.
- **Atomic Stock Reservation**: Reservasi stok berbasis row-locking (`InventoryService`) untuk mencegah overselling.
- **Payment Gateway Midtrans Snap & COD**: Integrasi Midtrans Snap (`enabled_payments`: QRIS, VA Bank, E-Wallet, Kartu Kredit) dengan verifikasi webhook SHA-512 idempoten, serta opsi **COD (Bayar di Tempat)** yang otomatis lunas & tercatat ke ledger saat paket `DELIVERED`.
- **AnterIn Express Logistics**: Kalkulasi ongkos kirim berbasis jarak & berat (dapat dikonfigurasi Operator & disetujui Finance), tracking resi bertahap, walk-in shipment, serta koordinat GPS kurir.
- **Promosi, Banner, Flash Deal & Iklan Seller**: Admin mengelola Banner Homepage & Event Flash Deal (dengan live countdown timer); Seller mengelola diskon produk (searchable multi-picker) & banner iklan toko.
- **Realtime Chat, Help Center & Komunikasi Internal**: Chat Buyer ↔ Seller dan Help Center ↔ Moderator dengan centang 1/2/biru & indikator mengetik, serta panel **Pesan Manajemen** antar-role (1 arah pengumuman / 2 arah balasan).
- **Finance Governance, Return 4-Tahap & Invoice PDF**: Aturan komisi Global/Per-Toko/Per-Kategori, rekonsiliasi ledger, alur retur 4 tahap (Buyer → Moderator → Seller → Finance), dan cetak/download **Invoice Penarikan Dana Seller**.
- **Pengujian Otomatis (PHPUnit):** `71` test suite terverifikasi (`php artisan test`).

### Catatan Tambahan Menjalankan Project

1. Pastikan **PHP >= 8.2**, **Composer**, dan **Node.js >= 18** terpasang.
2. Kedua file `.env.example` sudah tersedia di `backend/.env.example` dan `frontend/.env.example`.
3. Jika memakai MySQL/PostgreSQL, sesuaikan `DB_*` di `backend/.env`, lalu jalankan:
   ```bash
   cd backend
   composer install
   cp .env.example .env
   php artisan key:generate
   php artisan migrate --seed
   php artisan storage:link
   php artisan test
   php artisan serve
   ```
4. Untuk frontend:
   ```bash
   cd frontend
   npm install
   cp .env.example .env
   npm run build
   npm run dev
   ```

---

## 📄 Dokumentasi

Silakan baca dokumen arsitektur dan spesifikasi pada folder `docs/`:
- [PRD.md](docs/PRD.md)
- [ERD.md](docs/ERD.md)
- [API-CONTRACT.md](docs/API-CONTRACT.md)
- [BACKEND-TASKS.md](docs/BACKEND-TASKS.md)
- [FRONTEND-TASKS.md](docs/FRONTEND-TASKS.md)
