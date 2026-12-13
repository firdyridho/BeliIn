# Laporan Tugas Akhir — Platform Marketplace BeliIn

**Nama Project:** BeliIn — Multi-Seller Marketplace & Integrated AnterIn Logistics  
**Stack Teknologi:** Laravel 11 (REST API, Modular Monolith) + React 18 TypeScript (Vite, Tailwind CSS)  
**Link Video Presentasi YouTube:** `[Tempelkan Link YouTube Unlisted Di Sini]`  
**Link Repository / Source Code:** https://github.com/firdyridho/BeliIn  

---

## 1. Pendahuluan & Konsep Aplikasi

**BeliIn** adalah platform marketplace multi-toko (multi-seller) yang dirancang untuk menjembatani pembeli, penjual (UMKM/toko), layanan logistik internal (**AnterIn Express**), moderator, tim keuangan (**Finance**), dan administrator dalam satu ekosistem terpadu.

### Permasalahan yang Diselesaikan
1. **Checkout Multi-Toko dalam Satu Transaksi:** Pembeli dapat membeli barang dari beberapa toko berbeda sekaligus, dengan perhitungan ongkos kirim terpisah per toko dan satu tagihan pembayaran terpadu.
2. **Transparansi Logistik & Ongkos Kirim:** Terintegrasi dengan layanan logistik internal **AnterIn Express** (kalkulasi ongkir berdasarkan jarak koordinat & berat barang, tracking resi real-time, serta layanan pengiriman walk-in).
3. **Tata Kelola Keuangan & Retur yang Aman:** Setiap transaksi dicatat dalam buku besar (`financial_ledger_entries`), komisi dapat diatur secara Global maupun Per-Toko/Per-Kategori oleh Finance, serta alur pengajuan retur melewati 4 tahap verifikasi (Pembeli → Moderator → Seller → Finance).
4. **Komunikasi Realtime:** Tersedia chat Buyer ↔ Seller, Help Center yang terhubung langsung ke Moderator, serta panel komunikasi internal antar-role (Admin, Finance, Moderator, Seller).

---

## 2. Arsitektur Sistem & Implementasi Laravel

Backend BeliIn dibangun menggunakan **Laravel 11** dengan pendekatan **Modular Monolith** pada direktori `backend/app/Modules/`:

| Modul Laravel | Tanggung Jawab Utama |
| :--- | :--- |
| `Auth` | Autentikasi Laravel Sanctum, Role-Based Access Control (7 role), Alamat GPS, Notifikasi In-App, 2FA TOTP & Brute-Force Lockout. |
| `Catalog` | Kategori, Produk, Varian, Media Upload, Ulasan Produk, **Banner Homepage**, **Promo Event (Flash Deal Timer)**, **Seller Ads**, dan **Diskon Produk**. |
| `Inventory` | Manajemen stok tersedia, stok tereservasi (`InventoryReservation`), dan pencegahan *overselling* dengan database transaction & row-locking. |
| `Order` | Keranjang belanja multi-toko, Voucher Promo, Checkout terpadu, Pembatalan Pesanan, serta alur **Retur 4 Tahap**. |
| `Payment` | Integrasi **Midtrans Snap** (QRIS, VA Bank, E-Wallet, Kartu Kredit) + verifikasi webhook **SHA-512**, dukungan **COD**, Ledger Keuangan, **Finance Governance** (komisi, rekonsiliasi, payout seller, invoice pencairan). |
| `Seller` | Onboarding Seller, Profil & Logo/Banner Toko, Dashboard Penjualan, Manajemen Rekening & Penarikan Dana (`SellerPayout` + **Invoice PDF**). |
| `Shipping` | Provider **AnterIn Express** & JNE, kalkulasi tarif berbasis jarak Haversine + berat, manajemen kurir, walk-in shipment, dan tracking event. |
| `Chat` | Realtime Chat (`buyer_seller` & `support_moderator`) dengan status centang 1/2/biru (`sent`, `delivered_at`, `read_at`) & typing indicator, serta **Komunikasi Internal Manajemen** (`internal_notice` 1 arah / 2 arah). |
| `Admin` | Kontrol penuh pengguna/role (pembuatan akun non-pembeli), verifikasi seller, voucher, banner/event, dan monitoring lintas modul. |

### Mekanisme Teknis Utama di Laravel
- **Middleware RBAC (`EnsureUserHasRole`):** Membatasi akses endpoint berdasarkan role (`buyer`, `seller`, `admin`, `moderator`, `finance`, `anterin_operator`, `courier`).
- **Database Migrations & Seeders:** Seluruh skema tabel dikelola secara inkremental di `backend/database/migrations/` dan dapat dijalankan dengan `php artisan migrate --seed`.
- **Automated Testing (PHPUnit):** Terdapat **71 Feature & Unit Tests** (`php artisan test`) menggunakan SQLite `:memory:` yang memverifikasi seluruh alur bisnis dari registrasi, checkout, Midtrans webhook, COD, retur, finance governance, hingga chat realtime.

---

## 3. Pembagian Role & Fitur Utama

1. **Buyer (Pembeli):** Jelajah katalog & Flash Deal timer, keranjang multi-toko, checkout Midtrans / COD, lacak paket AnterIn, chat penjual, Help Center Moderator, ajukan retur & beri ulasan.
2. **Seller (Penjual):** Kelola produk & stok, atur diskon (searchable multi-picker), pasang iklan toko di beranda, proses pesanan & cetak resi, chat pembeli, lihat laporan laba & tarik saldo lengkap dengan **Download Invoice PDF**.
3. **Moderator:** Moderasi produk & ulasan, verifikasi tahap awal pengajuan retur terhadap standar aplikasi, serta membalas **Live Chat Help Center**.
4. **Finance:** Atur kebijakan biaya layanan & aturan komisi (Global / Dibedakan), setujui tarif AnterIn Express, verifikasi payout seller, proses pencairan refund retur, rekonsiliasi & ekspor laporan CSV.
5. **Operator & Kurir AnterIn:** Tugaskan kurir, input paket walk-in, ajukan perubahan tarif ke Finance, dan update status pengiriman beserta koordinat GPS hingga `DELIVERED`.
6. **Admin:** Buat akun staf internal, verifikasi toko baru, kelola kategori, voucher, banner homepage, event Flash Deal, dan kirim pesan/pengumuman manajemen.

---

## 4. Panduan Instalasi & Pengujian

```bash
# 1. Backend Laravel
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
php artisan test
php artisan serve

# 2. Frontend React + Vite
cd frontend
npm install
cp .env.example .env
npm run build
npm run dev
```

---

## 5. Kesimpulan

Platform **BeliIn** berhasil mengimplementasikan ekosistem e-commerce multi-seller yang lengkap dengan integrasi pembayaran Midtrans & COD, logistik AnterIn Express, tata kelola keuangan & retur yang teraudit, serta komunikasi realtime antar pengguna, penjual, dan pengelola platform, yang seluruhnya telah teruji melalui 71 automated tests PHPUnit.
