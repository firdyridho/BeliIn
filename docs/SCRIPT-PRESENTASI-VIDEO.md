# Panduan & Naskah Video Presentasi Tugas Akhir (Maksimal 40 Menit)

Target durasi total: **28 – 35 menit** (aman di bawah batas maksimal **40 menit**), diunggah ke **YouTube (Unlisted)** lalu cantumkan link-nya di `README.md` dan Laporan.

---

## Pembagian Segmen Video

### Segmen 1: Konsep Aplikasi & Arsitektur Sistem (00:00 – 05:00)
1. **Perkenalan Tim & Judul Project:** *BeliIn — Multi-Seller Marketplace & Integrated AnterIn Logistics*.
2. **Latar Belakang & Konsep:**
   - Masalah belanja di banyak toko sekaligus (multi-seller checkout), transparansi ongkir, keamanan retur, dan komunikasi cepat ke penjual/moderator.
   - 7 Role yang terhubung: **Buyer, Seller, Operator AnterIn, Kurir, Moderator, Finance, dan Admin**.
3. **Arsitektur:** Backend **Laravel 11 (Modular Monolith + Sanctum REST API)** dan Frontend **React TypeScript + Tailwind CSS**.

---

### Segmen 2: Demo Fitur Utama Aplikasi (05:00 – 25:00)
> **Tips:** Siapkan 2–3 tab browser (mis. Tab 1: Buyer, Tab 2: Seller, Tab 3: Admin/Moderator/Finance) agar demo terasa hidup dan realtime!

1. **Halaman Utama & Promosi (3 menit):**
   - Tunjukkan Top Promo Bar, Hero Carousel Studio, **Flash Deal dengan Countdown Timer**, Produk Diskon (`-XX%`), Split Promo Banners, dan halaman **404** yang clean.
2. **Alur Belanja Buyer → Midtrans & COD (5 menit):**
   - Buka produk dari 2 toko berbeda → masukkan ke keranjang → pilih alamat → lihat pilihan ongkir **AnterIn Express** & JNE beserta estimasi hari.
   - Tunjukkan pemilih metode pembayaran ala Shopee (**QRIS, VA, E-Wallet, Kartu Kredit via Midtrans Snap**, dan **COD**).
3. **Alur Seller Centre (5 menit):**
   - Login sebagai Seller → tunjukkan logo & profil toko di sidebar → kelola produk & stok → masuk ke **Diskon & Iklan** (tunjukkan *searchable multi-product picker* dan pasang iklan toko).
   - Proses pesanan masuk & terbitkan resi AnterIn Express.
   - Buka **Keuntungan & Saldo** → tunjukkan rincian komisi dan klik **Invoice** untuk mendemonstrasikan **Download / Cetak Invoice PDF Penarikan Dana**.
4. **Logistik AnterIn Express & Rating Toko (3 menit):**
   - Login Operator/Kurir AnterIn → update status pengiriman hingga `DELIVERED` → kembali ke Buyer untuk melihat status selesai dan memberikan **Rating & Ulasan** (yang otomatis memperbarui **Rating Overall Toko**).
5. **Realtime Chat, Help Center & Pesan Manajemen (4 menit):**
   - Buyer kirim pesan ke Seller & ke **Help Center (Moderator)** → tunjukkan **indikator mengetik** dan **centang 1 → centang 2 abu-abu → centang 2 biru**.
   - Tunjukkan **Pesan Manajemen** (terpisah dari chat pembeli) di Admin/Finance/Seller: demo pesan **1 arah (tidak bisa dibalas)** vs **2 arah (bisa dibalas)**.
6. **Admin, Moderator & Finance Governance (3 menit):**
   - Tunjukkan kontrol Admin (Banner, Event Flash Deal Timer, Buat Akun Staf), Moderator (Verifikasi Retur & Live Chat Help Center), dan Finance (Kebijakan Komisi Global/Dibedakan, Rekonsiliasi Ledger, Payout & Refund).

---

### Segmen 3: Penjelasan Implementasi Laravel (25:00 – 33:00)
Buka kode di IDE dan jelaskan secara ringkas poin-poin berikut:
1. **Modular Monolith (`backend/app/Modules/`):** Tunjukkan folder `Auth`, `Catalog`, `Inventory`, `Order`, `Payment`, `Seller`, `Shipping`, `Chat`, `Admin`.
2. **Routing & Middleware RBAC (`backend/routes/api.php`):** Tunjukkan penggunaan `auth:sanctum` dan `role:admin`, `role:finance`, `role:moderator`.
3. **Database Migrations & Eloquent (`backend/database/migrations/`):** Tunjukkan tabel orders, seller_orders, payments, financial_ledger_entries, promo_events, banners, chat_conversations, dan chat_messages.
4. **Payment Gateway & Webhook SHA-512 (`MidtransPaymentGateway.php` & `PaymentWebhookController.php`):** Jelaskan bagaimana `enabled_payments` dikirim ke Midtrans Snap dan bagaimana signature SHA-512 diverifikasi.
5. **Automated Testing (`php artisan test`):** Jalankan `php artisan test` di terminal secara langsung dan tunjukkan **71 tests passed** sebagai bukti kualitas kode.

---

### Penutup (33:00 – 35:00)
- Ringkasan pencapaian project, penyebutan file `.env.example` & perintah `migrate --seed`, dan ucapan terima kasih.
