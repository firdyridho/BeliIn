# BeliIn — Aturan Kerja Tim & AI Agent (Repository Guidelines)

Aturan ini wajib dipatuhi oleh seluruh developer (**Backend** & **Frontend**) maupun AI coding agent yang bekerja di repository ini.

---

## 🔄 Aturan Wajib Git Workflow (Pull Before Code & Pull Before Push)

1. **Wajib `git pull` Sebelum Mulai Ngoding**
   - Sebelum membuat perubahan kode, menjalankan migration, atau mengerjakan task baru, **selalu jalankan `git pull origin <branch>`** (pada branch aktif, misalnya `staging` atau `main`).
   - Cek juga daftar task terbaru di `docs/BACKEND-TASKS.md` dan `docs/FRONTEND-TASKS.md` setelah pull.

2. **Wajib `git pull` Sebelum `git push`**
   - Sebelum melakukan `git push`, **selalu jalankan `git pull`** (atau `git pull --rebase origin <branch>`) terlebih dahulu untuk mengambil commit terbaru dari rekan tim dan menyelesaikan potensi konflik di lokal sebelum push ke remote.
   - Jangan pernah force-push (`git push --force`) ke `main` atau `staging`.

3. **Alur Branch**
   - Kerjakan pengembangan dan integrasi di branch **`staging`** terlebih dahulu (memicu deploy ke environment Staging VPS & Preview Vercel).
   - Merge ke **`main`** hanya setelah fitur/perubahan terverifikasi di `staging` (memicu deploy ke Production VPS & Production Vercel).

---

## 📋 Komunikasi Lintas Tim (Backend ↔ Frontend)

- **Butuh fitur/endpoint/perubahan dari Backend?** Catat di `docs/BACKEND-TASKS.md`.
- **Backend selesai bikin fitur/endpoint & butuh integrasi UI di Frontend?** Catat di `docs/FRONTEND-TASKS.md`.
- **Update API Contract:** Setiap perubahan endpoint, request payload, atau response JSON wajib dicatat di `docs/API-CONTRACT.md`.
- **Riwayat Task:** Setiap task yang sudah selesai wajib diubah statusnya menjadi `DONE` dan dipindahkan ke tabel **History (Completed Tasks)** di file task masing-masing.
