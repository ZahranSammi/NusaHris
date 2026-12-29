# NusaHRIS — Full-Stack HRIS (PostgreSQL + RBAC 3 Role + CRUD)

**Mata Kuliah:** Sistem Informasi Manajemen Sumber Daya Manusia (SIMSDM)  
**Tech Stack:** Vite + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui + Express 5 + PostgreSQL (`pg`)  
**Modul Inti:** **Modul 1 (Absensi & Cuti)** dan **Modul 2 (Penggajian / Payroll)**  
**RBAC:** **3 Role** (`HR_ADMIN`, `FINANCE`, `EMPLOYEE`) dengan **HttpOnly Session Cookie**, *Separation of Duties*, *Row-Level Scoping*, **No Self-Approval**, dan **Audit Log**.

---

## Cara Setup & Menjalankan

1. **Pastikan PostgreSQL 18 berjalan** (`postgresql-x64-18` berstatus *Running*) dan file `.env` sudah terisi (`PGPASSWORD`).
2. **Terapkan skema database & tabel RBAC:**
   ```bash
   npm run db:init
   ```
3. **Buat akun `HR_ADMIN` pertama (tanpa password default hardcoded):**
   ```bash
   npm run db:create-admin
   ```
4. **Jalankan Backend API + Frontend Vite bersamaan:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://127.0.0.1:3001/api/health`

---

## Ringkasan 3 Role RBAC

| Role | Scope | Hak Akses Utama |
|---|---|---|
| `HR_ADMIN` | `ALL` | Pengaturan perusahaan, CRUD **Master SDM**, penuh di **Modul 1 (Absensi & Cuti + Approval non-self)**, **User & Audit Log**, read-only ringkasan payroll. |
| `FINANCE` | `ALL` | Penuh di **Modul 2 (Penggajian — edit komponen gaji, verifikasi, bayar massal, Export CSV, cetak semua slip)**, read-only SDM & absensi, presensi & izin pribadi. |
| `EMPLOYEE` | `SELF` | Clock-In/Out pribadi, ajukan/edit/hapus cuti & lembur sendiri (`Menunggu`), lihat rekap absensi & **Slip Gaji pribadi** (Cetak PDF). |

Setelah login sebagai `HR_ADMIN`, buka tab **User & Audit** untuk membuat akun `FINANCE` dan `EMPLOYEE` lalu menautkannya ke NIP karyawan.

---

## Deploy Online (Vercel + Supabase PostgreSQL)

1. Buat project baru di **Supabase**, lalu salin connection string dari **Connect → Pooler** (Session atau Transaction Pooler).
2. Dari terminal laptop, inisialisasi skema & data ke Supabase (PowerShell):
   ```powershell
   $env:DATABASE_URL="postgresql://postgres.<REF>:<PASS>@aws-0-<REGION>.pooler.supabase.com:6543/postgres?pgbouncer=true"
   npm run db:init
   npm run db:seed-users
   npm run db:seed-1000
   ```
   *(Opsional: jalankan `npm run db:create-admin` bila ingin akun admin sendiri tanpa demo.)*
3. Buka **Vercel → Add New Project → Import** repo `ZahranSammi/NusaHris`.
4. Di **Environment Variables**, tambahkan:
   - `DATABASE_URL` = connection string Pooler Supabase
   - `PGSSL` = `true`
5. Klik **Deploy**. Frontend Vite (`dist/`) dan backend Express (`api/index.ts`) otomatis berjalan di **satu domain** (`/api/*`), sehingga cookie sesi `HttpOnly; SameSite=Lax` berfungsi normal tanpa masalah CORS.

> Lihat [`.env.example`](./.env.example) untuk contoh lengkap variabel environment lokal maupun cloud.
