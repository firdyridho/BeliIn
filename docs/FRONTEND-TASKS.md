# Frontend Tasks & Integration Log

Dokumen ini digunakan sebagai papan komunikasi dan pelacakan task untuk **tim Frontend** (React + TypeScript + Vite).  
Ketika tim **Backend** selesai membuat fitur/endpoint baru atau mengubah struktur API, tambahkan task integrasinya di sini agar tim Frontend langsung tahu apa yang harus dikerjakan.

> **Dokumen terkait:** [BACKEND-TASKS.md](./BACKEND-TASKS.md) | [API-CONTRACT.md](./API-CONTRACT.md) | [PRD.md](./PRD.md)

---

## 📌 Cara Pakai & Aturan Git (Wajib)

> **Aturan Wajib Git:**
> - **Sebelum mulai ngoding / mengerjakan task:** Wajib `git pull` terlebih dahulu agar kode dan daftar task selalu versi terbaru.
> - **Sebelum `git push`:** Wajib `git pull` lagi terlebih dahulu untuk sinkronisasi dengan commit rekan tim sebelum mengirim perubahan ke remote.

1. **Menambah Task Baru (Backend → Frontend / Internal Frontend):**
   - Gunakan ID berurutan: `FE-001`, `FE-002`, `FE-003`, dst.
   - Tambahkan baris ringkas di tabel **Active Tasks** dan detail singkatnya di bawah tabel menggunakan template yang tersedia.
   - Cantumkan endpoint yang sudah ready (di `staging` / `main`), contoh payload/response, serta halaman/komponen mana yang perlu dibuat atau diubah.
2. **Mengerjakan Task (Frontend):**
   - Ubah status menjadi `IN PROGRESS` saat mulai dikerjakan.
   - Jika saat integrasi ditemukan kekurangan endpoint, field kurang, atau bug API, buat task permintaan balik di [BACKEND-TASKS.md](./BACKEND-TASKS.md) (cantumkan referensi ID `FE-xxx`).
3. **Menyelesaikan Task & Mencatat History:**
   - Setelah selesai dan ter-deploy/test di `staging`, ubah status menjadi `DONE` dan pindahkan ke bagian **History (Completed Tasks)** lengkap dengan tanggal selesai, branch/commit hash, dan ringkasan halaman/komponen yang diubah.

---

## 📋 Status Legend

| Status | Arti |
| :--- | :--- |
| `OPEN` | Baru dibuat, menunggu dikerjakan |
| `IN PROGRESS` | Sedang dikerjakan |
| `NEED REVIEW` | Sudah di-push ke `staging`, siap dicek/ditest |
| `BLOCKED` | Menunggu endpoint/perbaikan dari Backend |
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
#### [FE-001] Judul singkat fitur / integrasi UI
- **Dari:** Backend / Frontend
- **Prioritas:** High / Medium / Low
- **Status:** OPEN
- **Tanggal Dibuat:** YYYY-MM-DD
- **Endpoint Terkait (Sudah Ready di Staging/Main):** `POST /api/v1/...`
- **Halaman / Komponen Terkait:** Mis. `CheckoutPage.tsx`, `src/api/checkout.ts`
- **Deskripsi Tugas:**
  Jelaskan fitur baru dari Backend atau perubahan UI/API yang perlu disambungkan.
- **Detail Request / Response / Aturan Validasi:**
  ```json
  {
    "example": "value"
  }
  ```
- **Catatan / Referensi:** Link ke `API-CONTRACT.md` / `BACKEND-TASKS.md` (jika ada).
````

---

## 📜 History (Completed Tasks)

Semua task yang sudah selesai dipindahkan ke tabel ini sebagai catatan riwayat integrasi & perubahan Frontend.

| ID | Judul Task | Dari | Tanggal Selesai | Branch / Commit | Ringkasan Perubahan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| — | *Belum ada riwayat task selesai* | — | — | — | — |
