# Backend Tasks & Request Log

Dokumen ini digunakan sebagai papan komunikasi dan pelacakan task untuk **tim Backend** (Laravel REST API).  
Tim **Frontend** dapat menambahkan permintaan endpoint baru, penambahan field response, filter/sorting, atau perbaikan bug API di sini. Tim **Backend** memperbarui statusnya dan mencatat riwayat penyelesaiannya.

> **Dokumen terkait:** [FRONTEND-TASKS.md](./FRONTEND-TASKS.md) | [API-CONTRACT.md](./API-CONTRACT.md) | [ERD.md](./ERD.md)

---

## 📌 Cara Pakai & Aturan Git (Wajib)

> **Aturan Wajib Git:**
> - **Sebelum mulai ngoding / mengerjakan task:** Wajib `git pull` terlebih dahulu agar kode dan daftar task selalu versi terbaru.
> - **Sebelum `git push`:** Wajib `git pull` lagi terlebih dahulu untuk sinkronisasi dengan commit rekan tim sebelum mengirim perubahan ke remote.

1. **Menambah Task Baru (Frontend → Backend / Internal Backend):**
   - Gunakan ID berurutan: `BE-001`, `BE-002`, `BE-003`, dst.
   - Tambahkan baris ringkas di tabel **Active Tasks** dan detail singkatnya di bawah tabel menggunakan template yang tersedia.
   - Set status awal ke `OPEN` dan tulis siapa pemintanya (`Frontend` / `Backend`) beserta tanggal.
2. **Mengerjakan Task (Backend):**
   - Ubah status menjadi `IN PROGRESS` saat mulai dikerjakan.
   - Jika ada perubahan API (URL, request body, response JSON), update juga [API-CONTRACT.md](./API-CONTRACT.md).
3. **Menyelesaikan Task & Mencatat History:**
   - Ubah status menjadi `DONE`, lalu pindahkan item tersebut ke bagian **History (Completed Tasks)** lengkap dengan tanggal selesai, branch/commit hash, dan catatan perubahan agar tim Frontend tahu sudah siap diintegrasikan.
   - Jika hasil task Backend membutuhkan lanjutan pekerjaan di Frontend, buat task pasangannya di [FRONTEND-TASKS.md](./FRONTEND-TASKS.md) (cantumkan referensi ID `BE-xxx`).

---

## 📋 Status Legend

| Status | Arti |
| :--- | :--- |
| `OPEN` | Baru dibuat, menunggu dikerjakan |
| `IN PROGRESS` | Sedang dikerjakan |
| `NEED REVIEW` | Sudah di-push ke `staging`, siap dicek/ditest |
| `BLOCKED` | Menunggu keputusan/klarifikasi dari pihak lain |
| `DONE` | Selesai, sudah masuk history |

---

## 🚧 Active Tasks

| ID | Judul Task | Dari | Prioritas | Status | Tanggal |
| :--- | :--- | :--- | :--- | :--- | :--- |
| — | *Belum ada task aktif* | — | — | — | — |

### Detail Active Tasks

*(Tambahkan detail task aktif di bawah ini menggunakan template.)*

---

## 📝 Template Task Baru (Copy-Paste)

````markdown
#### [BE-001] Judul singkat task / kebutuhan API
- **Dari:** Frontend / Backend
- **Prioritas:** High / Medium / Low
- **Status:** OPEN
- **Tanggal Dibuat:** YYYY-MM-DD
- **Target Endpoint / Modul:** `GET /api/v1/...` atau Modul Catalog / Order / dll.
- **Deskripsi Kebutuhan:**
  Jelaskan apa yang dibutuhkan, masalah yang terjadi, atau perilaku yang diharapkan.
- **Contoh Request / Response yang Diharapkan:**
  ```json
  {
    "example": "value"
  }
  ```
- **Catatan / Referensi:** Link ke `API-CONTRACT.md` / `FRONTEND-TASKS.md` (jika ada).
````

---

## 📜 History (Completed Tasks)

Semua task yang sudah selesai dipindahkan ke tabel ini sebagai catatan riwayat perubahan Backend.

| ID | Judul Task | Dari | Tanggal Selesai | Branch / Commit | Ringkasan Perubahan & Dampak ke Frontend |
| :--- | :--- | :--- | :--- | :--- | :--- |
| — | *Belum ada riwayat task selesai* | — | — | — | — |
