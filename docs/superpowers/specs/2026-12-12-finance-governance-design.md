# Desain Governance Keuangan, Aturan Komisi, Rekonsiliasi & Laporan — BeliIn

**Tanggal:** 2026-12-12  
**Branch Target:** `staging`  
**Status:** Draft untuk review & persetujuan  

---

## 1. Tujuan & Latar Belakang

Dokumen [PRD.md](../../PRD.md) dan [ERD.md](../../ERD.md) mendefinisikan peran **Finance** sebagai pengelola kebijakan keuangan, aturan komisi, rekonsiliasi, dan laporan platform. Pada implementasi saat ini, panel Finance baru menyediakan monitoring ringkasan kas, buku besar read-only, daftar payout seller, serta resolusi retur/refund. Sementara itu:
- Tarif komisi platform masih hardcoded `5%` (`0.05`) di beberapa controller (`FinanceDashboardController`, `SellerFinanceController`, `AdminDashboardController`).
- Biaya layanan aplikasi (`service_fee`) masih hardcoded flat `Rp 1.000` di `CheckoutService` dan `CheckoutPage.tsx`.
- Penarikan saldo seller langsung berstatus `completed` dengan `fee_amount = 0` dan batas minimal hardcoded `Rp 10.000`.
- Belum ada fitur rekonsiliasi, penyesuaian ledger append-only (`financial_adjustments`), maupun laporan keuangan yang dapat difilter dan diekspor.
- UI resolusi retur saat ini menggunakan pop-up modal, yang rentan tertutup tidak sengaja jika diklik di luar area modal.

Pembaruan ini melengkapi seluruh kapabilitas role `finance` (dan `admin`) agar dapat mengatur potongan/kebijakan aplikasi secara dinamis, menjaga konsistensi histori transaksi dengan snapshot, melakukan rekonsiliasi serta koreksi ledger, dan mengekspor laporan—dengan antarmuka berbasis halaman penuh tanpa pop-up modal.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Aturan Komisi Fleksibel (Default Global + Opsi Dibedakan):**
   - Mendukung tarif komisi **Global** sebagai default (5% / 500 basis points).
   - Menyediakan toggle/mode **Dibedakan** untuk membuat aturan khusus **per Kategori** atau **per Toko** lengkap dengan periode efektif (`effective_from`, `effective_until`), status aktif, dan prioritas evaluasi (`store > category > global`).
   - Menyimpan snapshot komisi pada setiap item order saat checkout (`commission_snapshots` & kolom snapshot di `order_items`/`seller_orders`) sehingga perubahan aturan tidak pernah mengubah histori transaksi lama.
2. **Kebijakan Keuangan & Potongan Aplikasi:**
   - Mengatur biaya layanan pembeli (`buyer_service_fee`: `flat` rupiah atau `percent` dengan batas maksimum opsional).
   - Mengatur biaya admin penarikan seller (`seller_payout_fee`: `flat` atau `percent`) dan minimal penarikan (`min_payout_amount`).
   - Mengatur mode pencairan seller (`payout_auto_approve`: otomatis langsung cair atau butuh persetujuan Finance).
   - Mengatur durasi reservasi stok checkout (`reservation_ttl_minutes`).
   - Menyediakan endpoint kebijakan biaya checkout agar `CheckoutPage.tsx` selalu sinkron dengan aturan backend.
3. **Alur Payout Seller Terkontrol:**
   - Jika `payout_auto_approve = true` (default), penarikan seller langsung memotong biaya admin payout dan berstatus `completed`.
   - Jika `payout_auto_approve = false`, penarikan seller masuk berstatus `pending` dan Finance dapat menyetujui (`approve`) atau menolak (`reject`) melalui halaman detail payout (tanpa pop-up).
4. **Rekonsiliasi & Penyesuaian Ledger Append-Only:**
   - Menjalankan pengecekan rekonsiliasi per rentang tanggal: membandingkan total `payments` (paid), mutasi `financial_ledger_entries`, `seller_payouts`, dan `refunds`, serta mendeteksi selisih (`discrepancy_amount`).
   - Mencatat koreksi/reversal melalui `financial_adjustments` yang otomatis membuat entri baru di `financial_ledger_entries` (`entry_type = 'adjustment'`).
5. **Laporan Keuangan & Ekspor:**
   - Menampilkan laporan transaksi, komisi, biaya layanan, payout, dan refund yang dapat difilter berdasarkan tanggal, toko, dan kategori.
   - Mendukung ekspor CSV (UTF-8) dan tampilan cetak laporan (`print` / PDF browser).
6. **UI Panel Finance Bebas Pop-Up Modal:**
   - Mengganti interaksi pop-up modal (termasuk modal resolusi retur yang sudah ada) menjadi halaman penuh / sub-halaman ber-route jelas (`/finance/*`) dengan navigasi kembali yang aman.

### Non-Goals
- Integrasi real-time dengan payment gateway disbursement pihak ketiga (bank transfer otomatis / Midtrans Iris / Xendit).
- Perhitungan pajak (PPN/PPh) dan dukungan multi-mata uang selain `IDR`.
- Sistem dompet internal / e-money buyer.

### Anti-Goals
- Mengubah atau menghapus baris yang sudah ada pada `financial_ledger_entries` (melanggar prinsip append-only).
- Menghitung ulang komisi order historis menggunakan aturan komisi baru.
- Menggunakan pop-up modal untuk form kebijakan, aturan komisi, resolusi retur, persetujuan payout, maupun adjustment.

---

## 3. Batasan Teknis & Kepatuhan (Constraints)

- **API & Envelope:** Tetap menggunakan REST API prefix `/api/v1` dengan format respons standar (`success`, `message`, `data`, `meta`, `error`) dan proteksi middleware `auth:sanctum` + `role:finance,admin`.
- **Backward Compatibility:** Apabila tabel kebijakan/aturan komisi belum memiliki entri custom, sistem harus jatuh ke nilai default awal (`commission_rate = 500 bps / 5%`, `buyer_service_fee = flat 1000`, `min_payout_amount = 10000`, `seller_payout_fee = 0`, `payout_auto_approve = true`, `reservation_ttl_minutes = 15`). Order lama tanpa snapshot komisi tetap dihitung fallback `5%` agar seluruh test dan data eksisting tetap valid.
- **Presisi Finansial:** Semua nilai uang disimpan sebagai integer rupiah (`unsignedBigInteger` / `BIGINT`). Persentase disimpan dalam satuan **basis points** (`100 bps = 1%`, `500 bps = 5%`, `250 bps = 2.5%`) untuk mencegah error floating-point.
- **Idempotensi & Concurrency:** Pembuatan `financial_adjustments` dan approval/reject payout wajib berjalan di dalam `DB::transaction` dengan `lockForUpdate()` dan `idempotency_key` unik pada ledger.
- **Git & Dokumentasi:** Dikerjakan di branch `staging`, dan perubahan endpoint wajib dicatat pada [docs/API-CONTRACT.md](../../API-CONTRACT.md).

---

## 4. Pendekatan Arsitektur yang Dipilih

### Opsi yang Dipertimbangkan
1. **Pendekatan A — Memperluas Modul `Payment` & Panel Finance Eksisting *(Dipilih)***
   - Menempatkan model, service, migration, dan controller kebijakan keuangan, komisi, rekonsiliasi, serta laporan di dalam `backend/app/Modules/Payment/`, lalu menghubungkannya ke `CheckoutService`, `SellerFinanceController`, dan `AdminDashboardController`.
   - Memperluas [FinanceLayout.tsx](../../../frontend/src/components/finance/FinanceLayout.tsx) dan memecah area Finance ke halaman/sub-halaman terstruktur di bawah `/finance/*`.
   - *Trade-off:* Modul `Payment` mencakup transaksi payment maupun treasury/kebijakan, namun tidak memecah namespace yang sudah stabil dan meminimalkan risiko regresi.
2. **Pendekatan B — Memisahkan Modul Baru `app/Modules/Finance/`**
   - Memindahkan `FinanceDashboardController` dan `FinancialLedgerEntry` ke modul baru.
   - *Trade-off:* Membutuhkan refactor banyak file dan test eksisting tanpa nilai tambah fungsional langsung.

**Keputusan:** Menggunakan **Pendekatan A** karena paling selaras dengan struktur modular monolith saat ini dan menjaga stabilitas fitur yang sudah berjalan.

---

## 5. Rancangan Backend & Skema Database

### 5.1 Tabel Baru & Perubahan Skema

1. **`financial_policies`** (menyimpan konfigurasi kebijakan aktif platform, 1 baris singleton `is_active = true` atau riwayat revisi):
   - `id`
   - `commission_mode` (`global` | `custom`, default `global` — ketika `global`, hanya aturan global yang dipakai dan aturan khusus per kategori/toko diabaikan sementara tanpa menghapusnya; ketika `custom`, prioritas evaluasi adalah `store > category > global`)
   - `buyer_service_fee_type` (`flat` | `percent`, default `flat`)
   - `buyer_service_fee_value` (`unsignedBigInteger`, rupiah jika `flat`, basis points jika `percent`, default `1000`)
   - `buyer_service_fee_max` (`unsignedBigInteger` nullable — batas atas rupiah bila tipe `percent`)
   - `seller_payout_fee_type` (`flat` | `percent`, default `flat`)
   - `seller_payout_fee_value` (`unsignedBigInteger`, default `0`)
   - `min_payout_amount` (`unsignedBigInteger`, default `10000`)
   - `payout_auto_approve` (`boolean`, default `true`)
   - `reservation_ttl_minutes` (`unsignedInteger`, default `15`)
   - `updated_by` (nullable FK ke `users`)
   - `notes` (`string` nullable)
   - `timestamps`

2. **`commission_rules`** (mendukung default Global dan aturan khusus per Kategori / Toko):
   - `id`
   - `name` (`string`)
   - `scope_type` (`global` | `category` | `store`, indexed)
   - `category_id` (nullable FK ke `categories`, nullOnDelete)
   - `store_id` (nullable FK ke `stores`, nullOnDelete)
   - `rate_basis_points` (`unsignedInteger` — mis. `500` = `5.00%`)
   - `fixed_amount` (`unsignedBigInteger`, default `0` — potongan nominal tetap per unit item bila ada)
   - `priority` (`integer`, default `0` — penentu tambahan jika ada aturan dengan scope sama)
   - `effective_from` (`timestamp` nullable)
   - `effective_until` (`timestamp` nullable)
   - `status` (`active` | `inactive`, default `active`)
   - `created_by` (nullable FK ke `users`)
   - `timestamps`

3. **`commission_snapshots`** + kolom snapshot pada `order_items` dan `seller_orders`:
   - Tambah pada `order_items`: `commission_rate_snapshot` (`unsignedInteger` nullable), `commission_amount_snapshot` (`unsignedBigInteger` nullable).
   - Tambah pada `seller_orders`: `commission_amount` (`unsignedBigInteger` nullable).
   - Tabel `commission_snapshots`: `id`, `order_item_id` (unique FK), `seller_order_id` (FK), `store_id` (FK), `commission_rule_id` (nullable FK `nullOnDelete`), `scope_type`, `rate_basis_points`, `fixed_amount`, `commission_amount`, `snapshot_json`, `created_at`.

4. **`reconciliations`** (riwayat proses rekonsiliasi per periode):
   - `id`
   - `reference_number` (`string` unique, mis. `REC-20261212-XXXXXX`)
   - `period_start` (`date`)
   - `period_end` (`date`)
   - `expected_payments_total` (`unsignedBigInteger`)
   - `ledger_credits_total` (`unsignedBigInteger`)
   - `seller_payouts_total` (`unsignedBigInteger`)
   - `refunds_total` (`unsignedBigInteger`)
   - `net_expected_cash` (`bigInteger`)
   - `net_ledger_cash` (`bigInteger`)
   - `discrepancy_amount` (`bigInteger`)
   - `status` (`matched` | `discrepancy` | `resolved`)
   - `notes` (`text` nullable)
   - `created_by` (FK `users`)
   - `resolved_by` (nullable FK `users`)
   - `resolved_at` (`timestamp` nullable)
   - `timestamps`

5. **`financial_adjustments`** (koreksi ledger append-only):
   - `id`
   - `reconciliation_id` (nullable FK `reconciliations`, nullOnDelete)
   - `ledger_entry_id` (nullable FK `financial_ledger_entries`, nullOnDelete — entri asal yang dikoreksi jika merujuk mutasi tertentu)
   - `account_owner_type` (`platform` | `seller`, default `platform`)
   - `account_owner_id` (`unsignedBigInteger`, default `1` untuk platform, atau `sellers.id` jika `account_owner_type = 'seller'`)
   - `adjustment_type` (`correction` | `reversal` | `manual_credit` | `manual_debit`)
   - `direction` (`credit` | `debit`)
   - `amount` (`unsignedBigInteger`)
   - `reason` (`text`)
   - `created_by` (FK `users`)
   - `created_at` (`timestamp`)
   - **Dampak ke Saldo Seller:** Jika `account_owner_type = 'seller'`, `adjustment` ikut memengaruhi `available_balance` & `net_profit` seller (`+amount` untuk `credit`, `-amount` untuk `debit`) dan tampil di riwayat transaksi `SellerFinanceSection`.

### 5.2 Layanan Inti Backend & Aturan Akuntansi

1. **`FinancialPolicyService` (`app/Modules/Payment/Services/FinancialPolicyService.php`)**
   - `getActivePolicy()`: membaca baris `financial_policies` terbaru (atau mengembalikan default object jika tabel kosong).
   - `calculateBuyerServiceFee(int $subtotalAfterDiscount): int`: menghitung flat rupiah atau `(int) round($subtotal * $bps / 10000)` dengan clamp `buyer_service_fee_max` jika diisi.
   - `calculateSellerPayoutFee(int $grossPayoutAmount): int`: menghitung biaya admin payout seller (flat atau bps) dengan batas aman tidak melebihi nominal penarikan.
2. **`CommissionService` (`app/Modules/Payment/Services/CommissionService.php`)**
   - `resolveRuleForProduct(int $storeId, ?int $categoryId, ?Carbon $at = null): array`:
     - Membaca `commission_mode` dari `FinancialPolicyService::getActivePolicy()`.
     - Jika `commission_mode === 'global'`, **hanya** mengevaluasi rule `scope_type = 'global'` yang `active` dan valid waktunya (mengabaikan sementara rule `category`/`store`), atau fallback default `500 bps` (`5%`), `fixed_amount = 0`.
     - Jika `commission_mode === 'custom'`, memilih rule `active` dengan jadwal efektif valid (`effective_from IS NULL OR effective_from <= $at` dan `effective_until IS NULL OR effective_until >= $at`) dengan urutan prioritas: `store` (cocok `store_id`) → `category` (cocok `category_id`) → `global` → fallback default `500 bps` (`5%`), `fixed_amount = 0`.
     - Jika ada >1 rule pada scope yang sama, pilih `priority DESC, id DESC`.
   - `computeItemCommission(int $lineTotal, int $quantity, array $rule): int`: `(int) round($lineTotal * $rule['rate_basis_points'] / 10000) + ($rule['fixed_amount'] * $quantity)`.
3. **Semantik Akuntansi Ledger & Rekonsiliasi (`ReconciliationService`):**
   - **`payment_received` (`PaymentService`):** Tetap mencatat satu entri `credit` (`account_owner_type = 'platform'`, `amount = payment.amount`). Tidak menulis baris kas terpisah untuk `commission_fee` agar tidak terjadi double-counting terhadap total kas masuk; rincian komisi terlacak lewat `commission_snapshots` & `seller_orders.commission_amount`.
   - **`seller_payout` (`SellerFinanceController` / `FinancePayoutController`):** Saldo seller berkurang sebesar gross `seller_payouts.amount`, sementara `financial_ledger_entries` (`entry_type = 'seller_payout'`, `direction = 'debit'`, `account_owner_type = 'seller'`, `account_owner_id = $seller->id`) mencatat **`net_amount`** (`amount - fee_amount`, yaitu kas aktual yang keluar dari rekening platform; saat `fee_amount = 0`, `net_amount === amount`).
   - **Rumus Rekonsiliasi Periode `[period_start 00:00:00, period_end 23:59:59]`:**
     - `expected_payments_total`: jumlah `payments.amount` di mana `paid_at` berada dalam periode (termasuk yang status akhirnya menjadi `refunded`, karena uang awalnya tetap pernah masuk saat `paid_at`, sehingga refund tidak mengurangi pemasukan dua kali).
     - `seller_payouts_total`: jumlah `seller_payouts.net_amount` dengan `status = 'completed'` dan `processed_at` dalam periode.
     - `refunds_total`: jumlah `return_requests.refund_amount` dengan `status = 'refunded'` dan `resolved_at` dalam periode.
     - `net_expected_cash = expected_payments_total - seller_payouts_total - refunds_total`.
     - `ledger_credits_total` & `ledger_debits_total`: dihitung dari `financial_ledger_entries` dengan `created_at` dalam periode untuk mutasi kas platform (`payment_received`, `seller_payout`, `refund`, dan `adjustment` yang `account_owner_type = 'platform'`; adjustment milik `seller` mengubah kewajiban/saldo seller tetapi tidak mengubah kas bank platform sampai dicairkan lewat payout).
     - `net_ledger_cash = ledger_credits_total - ledger_debits_total`.
     - `discrepancy_amount = net_expected_cash - net_ledger_cash` (`status`: `matched` jika `0`, `discrepancy` jika `!= 0`).
4. **Integrasi ke Alur Eksisting:**
   - `CheckoutService`: memakai `FinancialPolicyService` untuk `service_fee_amount` & `reservation_ttl_minutes`, serta `CommissionService` untuk mengisi `commission_rate_snapshot`, `commission_amount_snapshot` di `order_items`, `commission_amount` di `seller_orders`, dan membuat record `commission_snapshots`.
   - `SellerFinanceController`:
     - Membaca `commission_amount` dari `seller_orders` yang tersimpan (fallback 5% untuk order lama yang `commission_amount` masih `null`).
     - Memperhitungkan total `financial_adjustments` (`account_owner_type = 'seller'`, `account_owner_id = $seller->id`) dalam `available_balance = max(0, $settledNet + $sellerAdjustmentNet - $totalWithdrawn)` dan menampilkan adjustment tersebut di `recent_transactions`.
     - Mengirim kebijakan payout aktif (`min_payout_amount`, `payout_fee_type`, `payout_fee_value`, `payout_auto_approve`) pada `GET /seller/finance/summary`.
     - Pada `requestPayout()`: memvalidasi `amount >= min_payout_amount`, menghitung `fee_amount` & `net_amount = amount - fee_amount`. Jika `payout_auto_approve = true`, langsung `status = 'completed'` + catat `seller_payout` di ledger sebesar `net_amount`; jika `false`, buat `status = 'pending'` dan baru catat ke ledger ketika Finance menyetujui.
   - `FinanceDashboardController` & `AdminDashboardController`: menggunakan total komisi aktual dari `seller_orders.commission_amount` (fallback 5% untuk data lama), kas keluar payout dari `seller_payouts.net_amount`, serta membaca kebijakan aktif untuk label/overview.

### 5.3 Daftar Endpoint Baru & Diperbarui

**Public / Authenticated Buyer:**
- `GET /api/v1/checkout/fee-policy` — Mengembalikan konfigurasi `buyer_service_fee_type`, `buyer_service_fee_value`, `buyer_service_fee_max` untuk dipakai `CheckoutPage.tsx`.

**Finance & Admin (`/api/v1/finance/*`, middleware `auth:sanctum`, `role:finance,admin`):**
- `GET /finance/policies` — Ambil kebijakan keuangan aktif + ringkasan tarif global saat ini.
- `PUT /finance/policies` — Perbarui kebijakan biaya layanan pembeli, biaya payout seller, minimal payout, mode auto/manual approval, dan TTL reservasi.
- `GET /finance/commission-rules` — Daftar aturan komisi (mendukung filter `?scope=global|category|store|all`, `?status=active|inactive`, `?q=...`) beserta daftar opsi kategori & toko untuk dropdown.
- `POST /finance/commission-rules` — Buat aturan komisi Global atau Khusus (Kategori/Toko).
- `PUT /finance/commission-rules/{id}` — Ubah aturan komisi.
- `PATCH /finance/commission-rules/{id}/toggle` — Aktifkan / nonaktifkan aturan komisi.
- `DELETE /finance/commission-rules/{id}` — Hapus aturan komisi non-default.
- `POST /finance/payouts/{id}/approve` — Setujui payout seller berstatus `pending` dan catat entri ledger `seller_payout` secara idempoten.
- `POST /finance/payouts/{id}/reject` — Tolak payout seller berstatus `pending` dengan catatan alasan sehingga saldo kembali tersedia bagi seller.
- `GET /finance/reconciliations` — Riwayat rekonsiliasi + preview metrik periode berjalan.
- `POST /finance/reconciliations/preview` — Hitung pencocokan (`payments`, `ledger`, `payouts`, `refunds`) untuk rentang `period_start`–`period_end` sebelum disimpan.
- `POST /finance/reconciliations` — Simpan hasil rekonsiliasi (atau tandai `resolved`).
- `GET /finance/reconciliations/{id}` — Detail rekonsiliasi beserta adjustment terkait.
- `GET /finance/adjustments` — Daftar penyesuaian ledger (`financial_adjustments`).
- `POST /finance/adjustments` — Buat entri koreksi/reversal append-only ke `financial_adjustments` dan `financial_ledger_entries`.
- `GET /finance/reports` — Laporan keuangan teragregasi dengan filter `date_from`, `date_to`, `store_id`, `category_id`.
- `GET /finance/reports/export` — Unduh file CSV laporan keuangan sesuai filter aktif.

---

## 6. Rancangan Frontend (Zero-Popup / Page-Based Workspace)

Seluruh antarmuka Finance memakai halaman penuh dan sub-halaman di bawah `/finance/*` (tanpa pop-up modal agar tidak tertutup tidak sengaja dan nyaman dipakai untuk input angka/audit):

### 6.1 Struktur Navigasi & Rute (`/finance/*`)
Memperluas `FinanceLayout.tsx` dan memisahkan modul besar menjadi komponen/halaman terfokus:
1. `/finance` (`Ringkasan`) — KPI kas bersih, pendapatan platform (komisi aktual + biaya layanan), payout, refund, dan grafik tren 6 bulan.
2. `/finance/policies` (`Kebijakan & Komisi`) —
   - **Bagian A: Kebijakan Potongan Aplikasi & Payout** (form inline tersimpan langsung di halaman untuk Biaya Layanan Pembeli, Biaya Admin Payout, Minimal Penarikan, Mode Pencairan Otomatis vs Approval Manual, TTL Reservasi, plus simulator preview hitung biaya secara langsung).
   - **Bagian B: Aturan Komisi Penjualan** dengan **tombol segmented switcher persistent (`commission_mode`)** yang langsung menyimpan mode ke backend:
     - **Global (Default)** — Menetapkan `commission_mode = 'global'`; menampilkan & mengelola tarif komisi default platform sementara aturan khusus per kategori/toko tetap tersimpan namun tidak diterapkan.
     - **Dibedakan (Per Kategori / Per Toko)** — Menetapkan `commission_mode = 'custom'`; mengaktifkan evaluasi aturan khusus (`store > category > global`) serta tombol ke halaman form penuh `/finance/policies/commission/new` dan `/finance/policies/commission/:id/edit` (bukan modal).
3. `/finance/returns` & `/finance/returns/:id` (`Retur & Refund`) —
   - Mengganti modal resolusi retur yang lama dengan halaman detail penuh `/finance/returns/:id`: menampilkan bukti foto retur, detail item/toko/pembeli, riwayat catatan seller, serta panel aksi keputusan Finance (`Cairkan Refund` / `Tolak & Tutup`) dan catatan.
4. `/finance/payouts` & `/finance/payouts/:id` (`Payout Seller`) —
   - Filter status (`Semua`, `Pending Approval`, `Completed`, `Rejected`).
   - Klik baris payout `pending` membuka halaman detail `/finance/payouts/:id` untuk menyetujui atau menolak payout beserta catatan (tanpa pop-up).
5. `/finance/reconciliation` (`Rekonsiliasi & Ledger`) —
   - Tab/sub-view **Rekonsiliasi Periode** (pilih tanggal mulai–akhir → preview selisih antara Payment Masuk vs Ledger Kredit vs Payout & Refund → simpan run rekonsiliasi) + link ke halaman penuh `/finance/reconciliation/adjustments/new` untuk mencatat koreksi `financial_adjustments`.
   - Tab/sub-view **Buku Besar (Ledger)** yang sudah ada dengan filter tipe mutasi termasuk `adjustment`.
6. `/finance/reports` (`Laporan Keuangan`) —
   - Filter rentang tanggal, toko, dan kategori.
   - Ringkasan metrik terfilter + rincian tabel per toko/order.
   - Tombol **Export CSV** (download langsung dari backend/data terfilter) dan **Cetak / Simpan PDF** (`window.print()` dengan print-friendly layout).

### 6.2 Sinkronisasi Checkout & Seller Portal
- `CheckoutPage.tsx`: Mengambil kebijakan biaya layanan dari `GET /api/v1/checkout/fee-policy` dan menghitung `serviceFee` secara dinamis sesuai tipe (`flat` atau `percent` + max cap) agar selalu cocok dengan kalkulasi `CheckoutService` di backend.
- `SellerFinanceSection.tsx`: Menampilkan rincian komisi aktual dan menampilkan informasi biaya admin payout + minimal penarikan + estimasi dana diterima bersih serta keterangan apakah pencairan langsung cair atau menunggu approval Finance.

---

## 7. Apa yang Diserahkan ke Implementer / Rencana Kerja

- Penulisan migration exact, factory/seeder default `financial_policies` & `commission_rules` (global 5%), serta unit & feature tests PHPUnit yang memverifikasi:
  - Prioritas rule komisi (`store > category > global`) dan snapshot tidak berubah saat rule diubah.
  - Perhitungan `service_fee` (flat & percent + max cap) di `CheckoutService`.
  - Payout seller (auto-approve dengan fee, serta manual pending → approve/reject Finance).
  - Rekonsiliasi & pembuatan `financial_adjustments` append-only ke `financial_ledger_entries`.
  - Hak akses ketat (`403` untuk buyer/seller, `200/201` untuk `finance` dan `admin`).
- Pembaruan [docs/API-CONTRACT.md](../../API-CONTRACT.md) setelah kontrak final diterapkan.
- Verifikasi build frontend (`npm run build`), full PHPUnit test suite, dan inspeksi visual browser.
