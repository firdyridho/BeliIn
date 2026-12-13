# API Contract

## BeliIn REST API --- v1

**Base URL production:** `https://api.beliin.com/api/v1`\
**Base URL development:** `http://localhost:8000/api/v1`\
**Backend:** Laravel API-only\
**Frontend client:** React

Kontrak ini adalah baseline untuk menyepakati bentuk komunikasi
frontend-backend. Detail endpoint dapat berkembang, tetapi perubahan
harus didokumentasikan dan tidak boleh merusak client tanpa
versioning/deprecation plan.

------------------------------------------------------------------------

## 1. Prinsip API

-   REST JSON melalui HTTPS.
-   Prefix versi `/api/v1`.
-   Backend adalah sumber kebenaran untuk aturan bisnis.
-   Response konsisten menggunakan envelope.
-   Pagination menggunakan `data`, `meta`, dan `links`.
-   Tanggal menggunakan ISO 8601 UTC.
-   Nilai uang menggunakan integer rupiah dan currency `IDR` pada fase
    awal.
-   ID dapat berupa string untuk mendukung BIGINT/ULID tanpa mengubah
    kontrak client.
-   Gunakan idempotency untuk operasi yang berpotensi diulang.
-   Jangan mengirim secret provider ke frontend.

## 2. Headers

Request umum:

``` http
Accept: application/json
Content-Type: application/json
Authorization: Bearer <access_token>
```

Untuk operasi idempotent:

``` http
Idempotency-Key: <unique-client-generated-key>
```

Untuk upload multipart:

``` http
Content-Type: multipart/form-data
```

## 3. Format response

### Success

``` json
{
  "success": true,
  "message": "Products retrieved successfully",
  "data": [],
  "meta": {
    "current_page": 1,
    "per_page": 20,
    "total": 0,
    "last_page": 1
  }
}
```

### Single resource

``` json
{
  "success": true,
  "message": "Product retrieved successfully",
  "data": {
    "id": "prd_123",
    "name": "Contoh Produk"
  }
}
```

### Error

``` json
{
  "success": false,
  "message": "The given data was invalid.",
  "error": {
    "code": "VALIDATION_ERROR",
    "details": {
      "email": ["The email field is required."]
    }
  },
  "request_id": "req_abc123"
}
```

## 4. HTTP status conventions

  Status   Makna
  -------- ----------------------------------------------
  200      Request berhasil
  201      Resource berhasil dibuat
  202      Request diterima untuk diproses asynchronous
  204      Berhasil tanpa response body
  400      Request tidak valid secara umum
  401      Belum login/token tidak valid
  403      Tidak memiliki permission
  404      Resource tidak ditemukan
  409      Konflik state/stok/idempotency
  422      Validasi gagal
  429      Rate limit
  500      Kesalahan server
  503      Layanan sementara tidak tersedia

## 5. Auth endpoints

  -------------------------------------------------------------------------------
  Method            Endpoint                  Auth              Keterangan
  ----------------- ------------------------- ----------------- -----------------
  POST              `/auth/register`          Public            Membuat akun

  POST              `/auth/login`             Public            Login

  POST              `/auth/logout`            User              Logout/revoke
                                                                token

  GET               `/auth/me`                User              Profil user aktif

  POST              `/auth/email/verify`      User              Verifikasi
                                                                email/token

  POST              `/auth/otp/request`       Public/User       Meminta OTP
                                                                dengan rate limit

  POST              `/auth/otp/verify`        Public/User       Memvalidasi OTP

  POST              `/auth/password/forgot`   Public            Memulai reset
                                                                password

  POST              `/auth/password/reset`    Public            Reset password
  -------------------------------------------------------------------------------

### Register request

``` json
{
  "name": "Nama Pengguna",
  "email": "user@example.com",
  "phone": "08xxxxxxxxxx",
  "password": "strong-password",
  "password_confirmation": "strong-password"
}
```

### Login request

``` json
{
  "login": "user@example.com",
  "password": "strong-password",
  "device_name": "Chrome Desktop"
}
```

## 6. User & address endpoints

  Method   Endpoint                   Keterangan
  -------- -------------------------- ---------------
  GET      `/profile`                 Lihat profil
  PATCH    `/profile`                 Ubah profil
  GET      `/addresses`               Daftar alamat
  POST     `/addresses`               Tambah alamat
  GET      `/addresses/{addressId}`   Detail alamat
  PATCH    `/addresses/{addressId}`   Ubah alamat
  DELETE   `/addresses/{addressId}`   Hapus alamat

## 7. Public catalog endpoints

  Method   Endpoint                    Keterangan
  -------- --------------------------- ---------------------------
  GET      `/categories`               Daftar kategori
  GET      `/categories/{slug}`        Detail kategori
  GET      `/products`                 List/search/filter produk
  GET      `/products/{slug}`          Detail produk
  GET      `/stores/{slug}`            Profil toko publik
  GET      `/stores/{slug}/products`   Produk toko

Query contoh:

``` http
GET /products?q=sepatu&category=fashion&min_price=50000&max_price=500000&sort=price_asc&page=1&per_page=20
```

Parameter filter/sort harus di-whitelist backend.

## 8. Seller onboarding & store endpoints

  ---------------------------------------------------------------------------------------
  Method            Endpoint                          Auth/Permission   Keterangan
  ----------------- --------------------------------- ----------------- -----------------
  POST              `/seller/applications`            User              Ajukan seller

  GET               `/seller/application`             Seller applicant  Status pengajuan

  POST              `/seller/application/documents`   Seller applicant  Upload dokumen

  GET               `/seller/store`                   Seller            Detail toko
                                                                        sendiri

  PATCH             `/seller/store`                   Seller            Ubah toko

  GET               `/seller/dashboard`               Seller            Ringkasan
                                                                        dashboard
  ---------------------------------------------------------------------------------------

Admin: \| Method \| Endpoint \| Permission \| Keterangan \|
\|---\|---\|---\|---\| \| GET \| `/admin/seller-applications` \|
seller.review \| Daftar pengajuan \| \| GET \|
`/admin/seller-applications/{id}` \| seller.review \| Detail \| \| POST
\| `/admin/seller-applications/{id}/approve` \| seller.review \| Setujui
\| \| POST \| `/admin/seller-applications/{id}/reject` \| seller.review
\| Tolak dengan alasan \|

## 9. Seller catalog & inventory endpoints

  ------------------------------------------------------------------------------------------------
  Method            Endpoint                                  Permission         Keterangan
  ----------------- ----------------------------------------- ------------------ -----------------
  GET               `/seller/products`                        product.view       Produk toko

  POST              `/seller/products`                        product.create     Buat produk

  GET               `/seller/products/{productId}`            product.view       Detail

  PATCH             `/seller/products/{productId}`            product.update     Ubah

  DELETE            `/seller/products/{productId}`            product.delete     Arsip/hapus
                                                                                 sesuai aturan

  POST              `/seller/products/{productId}/images`     product.update     Upload gambar

  POST              `/seller/products/{productId}/variants`   product.update     Tambah varian

  PATCH             `/seller/variants/{variantId}`            product.update     Ubah varian

  GET               `/seller/inventory`                       inventory.view     Daftar stok

  PATCH             `/seller/inventory/{variantId}`           inventory.update   Penyesuaian stok
  ------------------------------------------------------------------------------------------------

Backend harus memastikan seller hanya dapat mengakses produk/store
miliknya.

## 10. Cart & checkout endpoints

  Method   Endpoint                 Auth    Keterangan
  -------- ------------------------ ------- ----------------------------------------
  GET      `/cart`                  Buyer   Lihat cart
  POST     `/cart/items`            Buyer   Tambah item
  PATCH    `/cart/items/{itemId}`   Buyer   Ubah quantity
  DELETE   `/cart/items/{itemId}`   Buyer   Hapus item
  POST     `/checkout/preview`      Buyer   Hitung ulang estimasi
  POST     `/checkout`              Buyer   Buat order + seller orders + reservasi

### Checkout preview request

``` json
{
  "address_id": "addr_123",
  "items": [
    {
      "variant_id": "var_123",
      "quantity": 2
    }
  ],
  "voucher_codes": ["HEMAT10"],
  "shipping_selections": [
    {
      "store_id": "store_1",
      "provider_code": "anterin",
      "service_code": "same_day"
    }
  ]
}
```

### Checkout request

``` json
{
  "address_id": "addr_123",
  "items": [
    {
      "variant_id": "var_123",
      "quantity": 2
    }
  ],
  "voucher_codes": ["HEMAT10"],
  "shipping_selections": [
    {
      "store_id": "store_1",
      "provider_code": "anterin",
      "service_code": "same_day"
    }
  ],
  "payment_method": "midtrans_qris",
  "notes": "Mohon dikemas dengan aman"
}
```

Opsi `payment_method` yang didukung pada `POST /checkout`:
- `midtrans_qris` / `qris` — QRIS (Midtrans Snap `enabled_payments`: `other_qris`, `gopay`, `shopeepay`)
- `midtrans_va` / `va` — Virtual Account Bank (Midtrans Snap `enabled_payments`: `bca_va`, `bni_va`, `bri_va`, `permata_va`, `echannel`, `cimb_va`)
- `midtrans_ewallet` — E-Wallet (Midtrans Snap `enabled_payments`: `gopay`, `shopeepay`, `dana`)
- `midtrans_card` — Kartu Kredit/Debit (Midtrans Snap `enabled_payments`: `credit_card`)
- `cod` — Bayar di Tempat (langsung mengonfirmasi order ke status `processing` / seller `accepted` dan melunasi tagihan + ledger otomatis saat kurir menandai `DELIVERED`).

Pada `GET /shipping/rates`, setiap opsi layanan kini menyertakan `rate_key` (`"{provider_code}:{service_code}"`), `shipping_service_id`, serta `etd` berbasis jarak rute secara realistis.

Header wajib:

``` http
Idempotency-Key: checkout-unique-key
```

### Checkout response (contoh)

``` json
{
  "success": true,
  "message": "Checkout created",
  "data": {
    "order_id": "ord_123",
    "order_number": "BL-2026-000123",
    "payment_status": "pending",
    "expires_at": "2026-11-22T10:15:00Z",
    "totals": {
      "subtotal_amount": 250000,
      "discount_amount": 10000,
      "shipping_amount": 15000,
      "service_fee_amount": 2000,
      "total_amount": 257000,
      "currency": "IDR"
    },
    "seller_orders": [
      {
        "id": "sord_1",
        "store_name": "Toko Contoh",
        "seller_status": "awaiting_payment",
        "shipment_id": "shp_1"
      }
    ]
  }
}
```

Semua nominal pada response merupakan hasil kalkulasi backend. Client
tidak boleh menentukan total final. Reservasi stok dibuat dalam
transaksi yang sama dengan pembuatan order atau melalui workflow yang
memiliki kompensasi aman.

## 11. Payment endpoints

  -------------------------------------------------------------------------------------------
  Method            Endpoint                              Auth              Keterangan
  ----------------- ------------------------------------- ----------------- -----------------
  POST              `/orders/{orderId}/payment-intents`   Buyer             Membuat instruksi
                                                                            pembayaran

  GET               `/orders/{orderId}/payment`           Buyer             Status pembayaran

  POST              `/webhooks/payments/{provider}`       Provider          Webhook provider
                                                          signature         

  POST              `/payments/{idOrRef}/sync`            Buyer             Sinkronisasi status
                                                                            Midtrans Snap aktif

  GET               `/orders/{orderId}`                   Buyer             Detail order
  -------------------------------------------------------------------------------------------

> **Implementasi Gateway Aktif:** Mendukung **Midtrans Snap** (`PAYMENT_DRIVER=midtrans` atau `auto` bila `MIDTRANS_SERVER_KEY` terisi) dengan verifikasi webhook SHA-512 pada `POST /webhooks/payment/midtrans`, serta fallback **SimulatedPaymentGateway** (`POST /payments/{idOrRef}/simulate-pay`) saat mode sandbox lokal tanpa API key.

Webhook: - Verifikasi signature dari provider. - Validasi nominal,
currency, merchant reference, dan status. - Simpan event provider. -
Proses secara idempotent. - Jangan percaya status dari browser/client. -
Konversi reservasi menjadi stok terjual setelah payment success
terverifikasi. - Lepaskan reservasi jika payment expired/failed sesuai
aturan.

## 12. Order endpoints

Buyer: \| Method \| Endpoint \| Keterangan \| \|---\|---\|---\| \| GET
\| `/orders` \| Daftar parent orders \| \| GET \| `/orders/{orderId}` \|
Detail checkout \| \| POST \| `/orders/{orderId}/cancel` \| Ajukan
pembatalan \|

Seller: \| Method \| Endpoint \| Keterangan \| \|---\|---\|---\| \| GET
\| `/seller/orders` \| Daftar seller orders \| \| GET \|
`/seller/orders/{sellerOrderId}` \| Detail \| \| POST \|
`/seller/orders/{sellerOrderId}/accept` \| Terima pesanan \| \| POST \|
`/seller/orders/{sellerOrderId}/reject` \| Tolak sesuai aturan \| \|
POST \| `/seller/orders/{sellerOrderId}/process` \| Mulai proses \| \|
POST \| `/seller/orders/{sellerOrderId}/ready-to-ship` \| Siap dikirim
\| \| POST \| `/seller/orders/{sellerOrderId}/complete` \| Tandai
selesai jika diizinkan \|

## 13. Shipping & AnterIn endpoints

Buyer: \| Method \| Endpoint \| Keterangan \| \|---\|---\|---\| \| POST
\| `/shipping/rates` \| Mencari opsi tarif \| \| GET \|
`/shipments/{shipmentId}/tracking` \| Riwayat tracking \|

Seller: \| Method \| Endpoint \| Keterangan \| \|---\|---\|---\| \| GET
\| `/seller/shipments` \| Shipment toko \| \| POST \|
`/seller/shipments/{shipmentId}/handover` \| Konfirmasi serah paket \|

AnterIn operator/courier: \| Method \| Endpoint \| Keterangan \|
\|---\|---\|---\| \| GET \| `/anterin/shipments` \| Daftar shipment \|
\| POST \| `/anterin/shipments/{shipmentId}/assign` \| Assign kurir \|
\| GET \| `/courier/tasks` \| Tugas kurir \| \| POST \|
`/courier/tasks/{assignmentId}/pickup` \| Konfirmasi pickup \| \| POST
\| `/courier/tasks/{assignmentId}/status` \| Update status \| \| POST \|
`/courier/tasks/{assignmentId}/proof` \| Upload bukti delivery \|

Provider webhook: \| Method \| Endpoint \| Keterangan \|
\|---\|---\|---\| \| POST \| `/webhooks/shipping/{provider}` \| Update
tracking dari provider \|

## 14. Return, refund & review endpoints

  -------------------------------------------------------------------------------------------------
  Method            Endpoint                                   Auth               Keterangan
  ----------------- ------------------------------------------ ------------------ -----------------
  POST              `/seller-orders/{sellerOrderId}/returns`   Buyer              Buat pengajuan
                                                                                  retur

  GET               `/returns`                                 Buyer/Seller       Daftar retur
                                                                                  sesuai akses

  GET               `/returns/{returnId}`                      Pihak terkait      Detail retur

  POST              `/returns/{returnId}/approve`              Seller/Moderator   Setujui
                                                               sesuai aturan      

  POST              `/returns/{returnId}/reject`               Seller/Moderator   Tolak dengan
                                                               sesuai aturan      alasan

  POST              `/returns/{returnId}/evidence`             Pihak terkait      Tambah bukti

  POST              `/orders/{orderId}/confirm-received`       Buyer              Konfirmasi
                                                                                  diterima

  POST              `/order-items/{orderItemId}/reviews`       Verified buyer     Buat ulasan

  POST              `/reviews/{reviewId}/reply`                Seller             Balas ulasan
  -------------------------------------------------------------------------------------------------

Refund dibuat melalui proses internal yang terotorisasi; jangan
menyediakan endpoint publik untuk mengubah status refund sesuka client.

## 15. Admin & finance endpoints

Contoh area endpoint: - `/admin/users` - `/admin/stores` -
`/admin/products` - `/admin/categories` - `/admin/reports` -
`/admin/moderation` - `/admin/configurations` -
`/admin/commission-rules` - `/admin/financial-reports` -
`/admin/settlements` - `/admin/audit-logs`

Finance dapat mengelola aturan komisi/biaya, rekonsiliasi, dan laporan
sesuai permission. Pencairan dana sebaiknya dijalankan melalui workflow
yang terkontrol dan provider, dengan approval/audit sesuai kebijakan.

## 16. Promotion, ads, membership, chat & notifications

Contoh endpoint: - `GET/POST/PATCH /seller/vouchers` -
`GET /vouchers/{code}/validate` -
`GET/POST/PATCH /seller/ad-campaigns` - `GET /seller/membership/plans` -
`POST /seller/membership/subscriptions` -
`GET /seller/membership/subscription` - `GET/POST /conversations` -
`GET/POST /conversations/{conversationId}/messages` -
`GET /notifications` - `POST /notifications/{notificationId}/read`

Fitur yang belum masuk MVP dapat ditambahkan pada versi API berikutnya
tanpa harus dibangun sekaligus.

## 17. Pagination, filtering, sorting

Contoh:

``` http
GET /seller/orders?status=processing&page=1&per_page=20&sort=-created_at
```

Response list menggunakan:

``` json
{
  "success": true,
  "message": "Orders retrieved",
  "data": [],
  "meta": {
    "current_page": 1,
    "per_page": 20,
    "total": 0,
    "last_page": 1
  },
  "links": {
    "first": null,
    "last": null,
    "prev": null,
    "next": null
  }
}
```

## 18. State machine utama

Jangan gabungkan semua status ke satu kolom.

-   Payment: `pending`, `paid`, `failed`, `expired`,
    `partially_refunded`, `refunded`.
-   Parent order: `pending_payment`, `paid`, `partially_fulfilled`,
    `completed`, `cancelled`.
-   Seller order: `awaiting_payment`, `new`, `accepted`, `processing`,
    `ready_to_ship`, `shipped`, `delivered`, `completed`, `cancelled`,
    `return_requested`, `returned`.
-   Shipment: `pending`, `awaiting_pickup`, `picked_up`, `in_transit`,
    `out_for_delivery`, `delivered`, `failed`, `returned`.
-   Return: `requested`, `under_review`, `approved`, `rejected`,
    `item_in_return_transit`, `received`, `resolved`, `disputed`.
-   Settlement: `pending`, `processing`, `paid`, `failed`, `reversed`.

Transisi harus divalidasi backend berdasarkan aktor, permission,
kondisi, dan histori status.

## 19. API security & operational requirements

-   Sanctum/token auth atau mekanisme yang dipilih harus dikonfigurasi
    aman untuk domain frontend.
-   Rate limit login, OTP, search, checkout, payment, dan endpoint
    upload.
-   CORS hanya mengizinkan origin resmi.
-   Validasi object ownership untuk mencegah IDOR.
-   Webhook memakai signature dan replay protection.
-   Audit log untuk aksi admin/finance/moderator.
-   Idempotency key untuk checkout, payment callback, refund, dan
    ledger.
-   Jangan mengirim raw provider secrets atau data sensitif yang tidak
    dibutuhkan.
-   Semua endpoint admin memerlukan permission eksplisit.
-   Gunakan request ID/correlation ID untuk tracing.

## 20. API versioning & change management

-   Perubahan backward-compatible dapat ditambahkan pada `/v1`.
-   Perubahan breaking harus menggunakan versi baru atau rencana
    deprecation yang jelas.
-   OpenAPI/Swagger menjadi sumber dokumentasi teknis.
-   Frontend dan backend menyepakati kontrak sebelum implementasi fitur.
-   Setiap endpoint wajib memiliki request schema, response schema,
    permission, error cases, dan test.

## 21. Addendum Implementasi Aktif (Reviews, Returns, Logistics, Finance)

Endpoint berikut aktif pada prefix `/api/v1`:

### Product Reviews
- `GET /products/{idOrSlug}/reviews` (Public): daftar ulasan `published`, rata-rata rating, dan distribusi 1–5 bintang.
- `POST /reviews/media/upload` (Buyer Auth, `multipart/form-data` field `image`): upload foto ulasan ke `/api/v1/media/reviews/...`.
- `POST /reviews` (Buyer Auth): kirim ulasan `{ order_item_id, rating, comment?, images? }` setelah `seller_status` mencapai `delivered`/`completed`.
- `GET /seller/reviews` (Seller Auth): daftar ulasan toko dan metrik ringkasan.
- `POST /seller/reviews/{id}/reply` (Seller Auth): kirim balasan `{ reply }` untuk ulasan toko.

### Return & Refund Requests (4-Tahap: Buyer → Moderator Standar Check → Seller → Finance)
- `GET /return-policy` (Public): baca standar retur global aplikasi BeliIn (`min_return_window_days`, `max_return_window_days`, `require_evidence_image`, `allowed_reason_codes`, `policy_guidelines`).
- `POST /returns/media/upload` (Buyer Auth, `multipart/form-data` field `image`): upload bukti retur ke `/api/v1/media/returns/...`.
- `GET /returns` (Buyer Auth): daftar pengajuan retur pembeli lengkap dengan catatan verifikasi Moderator, Seller, & Finance.
- `POST /returns` (Buyer Auth): buat pengajuan `{ seller_order_id, reason_code, reason_detail, evidence_image? }` untuk paket `delivered`/`completed`; memvalidasi bukti foto, alasan, dan batas hari sesuai standar global + standar produk (berstatus awal `requested`).
- `GET /seller/returns` (Seller Auth): daftar pengajuan retur yang masuk ke toko.
- `POST /seller/returns/{id}/respond` (Seller Auth): tanggapi `{ decision: "approve"|"reject", seller_note? }` — hanya dapat dijalankan setelah Moderator menyatakan lolos standar (`moderator_approved`).
- Seller juga dapat mengatur `return_window_days` & `return_policy_note` pada produk (`POST/PUT /seller/products`), yang otomatis ditolak bila bertentangan/lebih lemah dari standar global platform.

### AnterIn Logistics Panel (`role:anterin_operator,courier,admin`) & Dynamic Rates
- `GET /shipping/rates` (Public): hitung ongkos kirim dinamis AnterIn Express berbasis rumus Haversine (`origin_city`/`origin_lat`/`origin_lng` atau `store_id` -> `destination_city`/`destination_lat`/`destination_lng`) + berat paket (`weight_gram` / `total_weight`) dari aturan aktif `anterin_tariff_rules`.
- `GET /logistics/overview`: ringkasan metrik pengiriman (`walk_in_count`), daftar kurir aktif, serta layanan AnterIn aktif.
- `GET /logistics/shipments`: daftar resi marketplace (`marketplace`) maupun loket umum (`walk_in`), mendukung filter `status`, `shipment_type`, `courier_id`, dan pencarian `q`.
- `POST /logistics/walk-in-shipments` (`anterin_operator`/`admin`): buat pengiriman loket non-BeliIn (`sender_*`, `recipient_*`, koordinat GPS opsional, `shipping_service_id`, `weight_gram`, `is_paid`, `courier_id?`); otomatis menghitung tarif dinamis dan mencatat `walk_in_shipping` credit ke `financial_ledger_entries` bila `is_paid`.
- `POST /logistics/shipments/{id}/assign` (`anterin_operator`/`admin`): tugaskan `{ courier_id }`.
- `POST /logistics/media/upload`: upload foto bukti pengiriman.
- `POST /logistics/shipments/{id}/events`: update status `{ event_code, location, description, delivery_proof_image?, delivery_proof_note?, courier_lat?, courier_lng? }`.
- `POST /logistics/shipments/{id}/location`: perbarui koordinat GPS live kurir `{ courier_lat, courier_lng }` + `courier_location_updated_at`.
- `GET /logistics/tariffs`: daftar aturan tarif AnterIn aktif dan riwayat usulan perubahan tarif.
- `POST /logistics/tariff-proposals` (`anterin_operator`/`admin`): ajukan usulan tarif baru `{ service_code, base_fee, per_km_rate, per_kg_rate, min_fee, estimated_min_days?, estimated_max_days?, reason }` dengan status `pending` untuk disetujui Finance.

### Platform Finance, Policies, Commissions, Reconciliation & Reports (`role:finance,admin`)
- `GET /checkout/fee-policy` (Public): konfigurasi aktif biaya layanan pembeli (`buyer_service_fee_type`, `buyer_service_fee_value`, `buyer_service_fee_max`), `commission_mode`, dan `reservation_ttl_minutes`.
- `GET /finance/overview`: ringkasan dana masuk, `walk_in_shipping_revenue`, komisi aktual, biaya layanan, fee payout, payout seller, refund, saldo kas bersih, `commission_mode`, dan tren 6 bulan.
- `GET /finance/policies` & `PUT /finance/policies`: baca dan perbarui kebijakan keuangan (`commission_mode: "global"|"custom"`, `buyer_service_fee_*`, `seller_payout_fee_*`, `min_payout_amount`, `payout_auto_approve`, `reservation_ttl_minutes`).
- `GET /finance/anterin-tariffs`, `POST /finance/anterin-tariffs/{id}/approve`, `POST /finance/anterin-tariffs/{id}/reject`: tinjau, setujui, atau tolak usulan tarif AnterIn Express dari Operator (tarif baru langsung aktif saat `approve`).
- `GET /finance/commission-rules`, `POST /finance/commission-rules`, `PUT /finance/commission-rules/{id}`, `PATCH /finance/commission-rules/{id}/toggle`, `DELETE /finance/commission-rules/{id}`: kelola aturan komisi Global maupun Khusus (`category` / `store`) beserta `rate_basis_points`, `fixed_amount`, `priority`, dan rentang tanggal efektif.
- `GET /finance/ledger`: buku besar keuangan (`payment_received`, `walk_in_shipping`, `commission_fee`, `seller_payout`, `refund`, `adjustment`).
- `GET /finance/payouts`, `GET /finance/payouts/{id}`, `POST /finance/payouts/{id}/approve`, `POST /finance/payouts/{id}/reject`: daftar, detail, serta persetujuan/penolakan payout seller berstatus `pending`.
- `GET /finance/returns`, `GET /finance/returns/{id}`, `POST /finance/returns/{id}/resolve`: daftar, detail, dan penyelesaian retur `{ action: "refund"|"reject", finance_note? }` (hanya untuk retur berstatus `seller_approved` setelah lolos Moderator & Seller; mencatat entri debit refund idempoten di `financial_ledger_entries`).
- `GET /finance/reconciliations`, `POST /finance/reconciliations/preview`, `POST /finance/reconciliations`, `GET /finance/reconciliations/{id}`: preview pencocokan kas periode (`payments` vs `ledger` vs `payouts` & `refunds`) dan simpan histori run rekonsiliasi.
- `GET /finance/adjustments`, `POST /finance/adjustments`: catat penyesuaian/koreksi buku besar secara append-only (`platform` atau `seller`, langsung memengaruhi saldo siap tarik seller jika ditujukan ke `seller`).
- `GET /finance/reports` & `GET /finance/reports/export`: laporan keuangan terfilter (`date_from`, `date_to`, `store_id`, `category_id`) serta ekspor CSV UTF-8.

### Moderation (`role:moderator,admin`) & Super-Admin Control (`role:admin`)
- `GET /moderation/overview`: ringkasan statistik produk, ulasan, pengajuan retur menunggu verifikasi standar (`requested`), dan sengketa (`seller_rejected`).
- `GET /moderation/products`: daftar produk lintas toko dengan filter status/pencarian.
- `PATCH /moderation/products/{id}/status`: ubah status moderasi produk (`published` / `archived` / `draft`).
- `GET /moderation/reviews`: daftar ulasan pembeli lintas toko.
- `PATCH /moderation/reviews/{id}/status`: ubah status visibilitas ulasan (`published` / `hidden`) + hitung ulang rating toko.
- `GET /moderation/disputes`: daftar pengajuan retur beserta standar retur produk untuk verifikasi Moderator dan mediasi sengketa.
- `POST /moderation/disputes/{id}/verify`: verifikasi tahap 2 oleh Moderator `{ decision: "approve"|"reject", moderator_note }` terhadap standar aplikasi & produk (`requested` → `moderator_approved` atau `moderator_rejected`).
- `POST /moderation/disputes/{id}/escalate`: mediasi sengketa retur yang ditolak toko (`escalate_refund` → `seller_approved`, atau `close` → `closed`).
- `GET /moderation/return-policy` & `PUT /moderation/return-policy` (serta `GET/PUT /admin/return-policy`): kelola standar retur global platform BeliIn.
- `POST /admin/users` (`role:admin`): buat akun non-pembeli (`finance`, `moderator`, `anterin_operator`, `courier`, `seller` dengan toko aktif, atau `admin`); `PATCH /admin/users/{id}/roles` menolak promosi akun pembeli menjadi staf internal (`422 BUYER_ROLE_PROMOTION_FORBIDDEN`).
- `GET /admin/monitoring` (`role:admin`): ringkasan lintas modul Finance, Logistik AnterIn, Moderasi & Retur, serta histori terbaru untuk kontrol penuh Admin.

### Order Cancellation, Vouchers & Notifications
- `POST /orders/{id}/cancel` (Buyer Auth): batalkan pesanan `pending_payment` dan lepaskan reservasi stok aktif.
- `GET /vouchers` (Public): daftar voucher promo aktif (`BELIINHEMAT`, `DISKON10`, dll).
- `POST /vouchers/validate` (Auth): validasi `{ code, subtotal }` dan hitung nominal potongan.
- `POST /checkout` (Auth): mendukung field opsional `voucher_code`.
- `GET/POST /admin/vouchers`, `PATCH /admin/vouchers/{id}/toggle`, `DELETE /admin/vouchers/{id}` (`role:admin`): manajemen voucher promo.
- `GET /notifications`, `POST /notifications/{id}/read`, `POST /notifications/read-all` (Auth): daftar notifikasi in-app dan penandaan sudah dibaca.

### Security: 2FA Authenticator (TOTP) & Brute-Force Protection
- `POST /auth/login`: memiliki rate limit (`throttle:20,1`) serta penguncian akun sementara (`429 TOO_MANY_ATTEMPTS`) selama 15 menit setelah 5 kali percobaan login gagal. Jika user mengaktifkan 2FA, mengembalikan `{ requires_2fa: true, challenge_token, email }`.
- `POST /auth/login/2fa`: verifikasi `{ challenge_token, code }` dengan kode TOTP 6 digit atau recovery code untuk menerbitkan Sanctum token.
- `GET /auth/2fa/status` (Auth): status aktif 2FA dan jumlah recovery code tersisa.
- `POST /auth/2fa/setup` (Auth): membuat secret Base32 & `otpauth_uri` untuk aplikasi Authenticator.
- `POST /auth/2fa/enable` (Auth): validasi `{ code }` 6 digit untuk mengaktifkan 2FA dan menghasilkan 8 recovery codes.
- `POST /auth/2fa/disable` (Auth): nonaktifkan 2FA dengan konfirmasi `{ password }`.

### Promotions, Banners, Events, Seller Ads & Realtime Chat / Help Center
- `GET /promotions/home` (Public): showcase beranda (`top_bar`, `hero_banners`, `promo_splits`, `featured_event` beserta `ends_at` untuk countdown timer, `discounted_products`, `promoted_products`).
- `POST /promotions/ads/{id}/click` (Public): catat klik iklan seller.
- `GET/POST/PUT/DELETE /admin/banners`, `POST /admin/banners/upload`, `GET/POST/PUT/DELETE /admin/events`, `GET/PATCH /admin/seller-ads` (`role:admin`): kelola banner homepage, event Flash Deal dengan timer, serta moderasi iklan seller.
- `GET /seller/events`, `GET/POST/PUT/DELETE /seller/ads`, `POST /seller/banners/upload`, `PATCH /seller/products/{id}/discount` (`role:seller`): kelola diskon produk toko dan iklan banner toko.
- `GET /realtime/pulse` (Auth): heartbeat presence online (`last_seen_at`), auto-delivery pesan masuk (`delivered_at`), dan jumlah unread chat & notifikasi.
- `GET/POST /chat/conversations`, `GET /chat/conversations/{id}`, `POST /chat/conversations/{id}/messages`, `POST /chat/conversations/{id}/typing`, `POST /chat/conversations/{id}/read` (Auth): chat realtime Buyer ↔ Seller (`buyer_seller`) dan Help Center ↔ Moderator (`support_moderator`) dengan status centang 1 (`sent`), centang 2 abu-abu (`delivered`), centang 2 biru (`read`), dan indikator mengetik (`peer_is_typing`).
- `GET /internal-comms/recipients`, `GET /internal-comms/threads`, `POST /internal-comms/send`, `GET /internal-comms/threads/{id}`, `POST /internal-comms/threads/{id}/reply` (Auth): komunikasi internal & notifikasi antar-role (Admin, Moderator, Finance, Seller, Logistik) terpisah dari chat pembeli, mendukung mode **2 arah (`allow_reply=true`)** atau **pengumuman 1 arah (`allow_reply=false`)**.
- `GET /seller/payouts/{id}/invoice` (Seller Auth) & `GET /finance/payouts/{id}/invoice` (Finance/Admin Auth): data invoice resmi penarikan dana seller (`INV-WD-...`) siap cetak/download PDF.
- `StoreResource` kini menyertakan `rating_summary` (overall rating), `total_reviews`, dan `rating_breakdown` (5★–1★) dari seluruh ulasan produk toko.
