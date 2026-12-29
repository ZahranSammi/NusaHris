-- ============================================================================
-- NusaHRIS PostgreSQL Schema (2 Modul Inti + RBAC 3 Role + Audit Logs)
-- Roles: HR_ADMIN | FINANCE | EMPLOYEE
-- Tanpa data karyawan dummy — hanya metadata sistem (company_settings, roles,
-- permissions, role_permissions) yang di-seed otomatis.
-- ============================================================================

CREATE TABLE IF NOT EXISTS company_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  npwp TEXT NOT NULL,
  period TEXT NOT NULL,
  work_days INTEGER NOT NULL CHECK (work_days >= 1 AND work_days <= 31),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO company_settings (id, name, address, npwp, period, work_days)
VALUES (
  1,
  'PT Nusantara Distribusi Mandiri',
  'Kawasan Industri Jababeka II Blok C-14, Cikarang, Bekasi, Jawa Barat',
  '01.842.519.7-413.000',
  'Desember 2026',
  22
)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  department TEXT NOT NULL CHECK (
    department IN (
      'Warehouse & Logistics',
      'Teknologi Informasi',
      'Human Resources & GA',
      'Finance & Accounting',
      'Sales & Operations'
    )
  ),
  status TEXT NOT NULL CHECK (status IN ('Tetap (PKWTT)', 'Kontrak (PKWT)')),
  join_date DATE NOT NULL DEFAULT CURRENT_DATE,
  email TEXT NOT NULL UNIQUE,
  base_salary BIGINT NOT NULL CHECK (base_salary >= 0),
  fixed_allowance BIGINT NOT NULL DEFAULT 0 CHECK (fixed_allowance >= 0),
  daily_meal_transport BIGINT NOT NULL DEFAULT 60000 CHECK (daily_meal_transport >= 0),
  leave_quota INTEGER NOT NULL DEFAULT 12 CHECK (leave_quota >= 0),
  payroll_status TEXT NOT NULL DEFAULT 'Draft' CHECK (
    payroll_status IN ('Draft', 'Terverifikasi', 'Dibayarkan')
  ),
  avatar_bg TEXT NOT NULL DEFAULT '#EFEFFD',
  avatar_text TEXT NOT NULL DEFAULT '#5B4CE6',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendance_records (
  emp_id TEXT PRIMARY KEY REFERENCES employees(id) ON DELETE CASCADE,
  present INTEGER NOT NULL DEFAULT 0 CHECK (present >= 0 AND present <= 31),
  late INTEGER NOT NULL DEFAULT 0 CHECK (late >= 0 AND late <= 31),
  leave_days INTEGER NOT NULL DEFAULT 0 CHECK (leave_days >= 0 AND leave_days <= 31),
  sick INTEGER NOT NULL DEFAULT 0 CHECK (sick >= 0 AND sick <= 31),
  alpha INTEGER NOT NULL DEFAULT 0 CHECK (alpha >= 0 AND alpha <= 31),
  overtime_hours INTEGER NOT NULL DEFAULT 0 CHECK (overtime_hours >= 0 AND overtime_hours <= 200),
  today_in TEXT NOT NULL DEFAULT '-',
  today_out TEXT NOT NULL DEFAULT '-',
  method TEXT NOT NULL DEFAULT 'Web Geo-Tagging',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id TEXT PRIMARY KEY,
  emp_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('Lembur Operasional', 'Cuti Tahunan')),
  date_range TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 1 AND amount <= 31),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Menunggu' CHECK (
    status IN ('Menunggu', 'Disetujui', 'Ditolak')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS daily_attendance_logs (
  log_date DATE PRIMARY KEY,
  emp_count INTEGER NOT NULL DEFAULT 0,
  overtime_hours INTEGER NOT NULL DEFAULT 0,
  load_pct INTEGER NOT NULL DEFAULT 0 CHECK (load_pct >= 0 AND load_pct <= 100),
  total_hours INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- RBAC (3 Role: HR_ADMIN, FINANCE, EMPLOYEE) + Sessions + Audit Logs
-- ============================================================================

CREATE TABLE IF NOT EXISTS roles (
  code TEXT PRIMARY KEY CHECK (code IN ('HR_ADMIN', 'FINANCE', 'EMPLOYEE')),
  label TEXT NOT NULL,
  data_scope TEXT NOT NULL CHECK (data_scope IN ('ALL', 'SELF')),
  description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS permissions (
  code TEXT PRIMARY KEY,
  module TEXT NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_code TEXT NOT NULL REFERENCES roles(code) ON DELETE CASCADE,
  permission_code TEXT NOT NULL REFERENCES permissions(code) ON DELETE CASCADE,
  PRIMARY KEY (role_code, permission_code)
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role_code TEXT NOT NULL REFERENCES roles(code),
  emp_id TEXT UNIQUE REFERENCES employees(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_email TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  target_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indeks
CREATE INDEX IF NOT EXISTS idx_employees_department ON employees(department);
CREATE INDEX IF NOT EXISTS idx_leave_requests_emp_id ON leave_requests(emp_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON leave_requests(status);
CREATE INDEX IF NOT EXISTS idx_users_role_code ON users(role_code);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);

-- Seed 3 Roles
INSERT INTO roles (code, label, data_scope, description) VALUES
  ('HR_ADMIN', 'HR Admin', 'ALL', 'Kelola pengaturan perusahaan, user/role, audit log, Master SDM, dan penuh di Modul 1 (Absensi & Cuti).'),
  ('FINANCE', 'Finance & Payroll', 'ALL', 'Akses penuh Modul 2 (Penggajian), read-only absensi & SDM sebagai dasar kalkulasi gaji.'),
  ('EMPLOYEE', 'Karyawan (ESS)', 'SELF', 'Self-service presensi pribadi, pengajuan cuti/lembur sendiri, dan slip gaji pribadi.')
ON CONFLICT (code) DO UPDATE SET
  label = EXCLUDED.label,
  data_scope = EXCLUDED.data_scope,
  description = EXCLUDED.description;

-- Seed Permissions
INSERT INTO permissions (code, module, description) VALUES
  ('dashboard:view', 'dashboard', 'Melihat dashboard ringkasan sesuai scope'),
  ('company:read', 'company', 'Melihat profil perusahaan & periode aktif'),
  ('company:update', 'company', 'Mengubah pengaturan perusahaan & hari kerja'),
  ('employees:read', 'employees', 'Melihat data karyawan sesuai scope'),
  ('employees:create', 'employees', 'Menambah karyawan baru'),
  ('employees:update', 'employees', 'Mengubah data karyawan'),
  ('employees:delete', 'employees', 'Menghapus karyawan beserta data terkait'),
  ('attendance:read', 'attendance', 'Melihat rekap kehadiran sesuai scope'),
  ('attendance:clock', 'attendance', 'Melakukan Clock-In/Out pribadi'),
  ('attendance:update', 'attendance', 'Mengubah rekap absensi bulanan'),
  ('attendance:reset', 'attendance', 'Mereset rekap absensi karyawan ke 0'),
  ('leave:read', 'leave', 'Melihat daftar pengajuan cuti/lembur sesuai scope'),
  ('leave:create', 'leave', 'Membuat pengajuan cuti atau lembur'),
  ('leave:update', 'leave', 'Mengubah pengajuan cuti/lembur berstatus Menunggu'),
  ('leave:decide', 'leave', 'Menyetujui atau menolak pengajuan cuti/lembur (non-self)'),
  ('leave:delete', 'leave', 'Menghapus pengajuan cuti/lembur'),
  ('payroll:read', 'payroll', 'Melihat data penggajian sesuai scope'),
  ('payroll:update_comp', 'payroll', 'Mengubah gaji pokok, tunjangan & makan/transport'),
  ('payroll:update_status', 'payroll', 'Mengubah status pembayaran slip gaji'),
  ('payroll:process_all', 'payroll', 'Memproses & membayarkan semua slip gaji'),
  ('payroll:export_csv', 'payroll', 'Mengekspor rekap penggajian ke CSV'),
  ('payroll:print_slip', 'payroll', 'Mencetak slip gaji PDF'),
  ('users:manage', 'system', 'Mengelola akun login, role & tautan karyawan'),
  ('audit:read', 'system', 'Melihat riwayat audit log sistem')
ON CONFLICT (code) DO UPDATE SET
  module = EXCLUDED.module,
  description = EXCLUDED.description;

-- Sinkronisasi Role -> Permission (strict SoD)
DELETE FROM role_permissions;

INSERT INTO role_permissions (role_code, permission_code) VALUES
  -- HR_ADMIN (penuh Sistem, Master SDM, Modul 1 Absensi & Cuti; read-only ringkasan payroll)
  ('HR_ADMIN', 'dashboard:view'),
  ('HR_ADMIN', 'company:read'),
  ('HR_ADMIN', 'company:update'),
  ('HR_ADMIN', 'employees:read'),
  ('HR_ADMIN', 'employees:create'),
  ('HR_ADMIN', 'employees:update'),
  ('HR_ADMIN', 'employees:delete'),
  ('HR_ADMIN', 'attendance:read'),
  ('HR_ADMIN', 'attendance:clock'),
  ('HR_ADMIN', 'attendance:update'),
  ('HR_ADMIN', 'attendance:reset'),
  ('HR_ADMIN', 'leave:read'),
  ('HR_ADMIN', 'leave:create'),
  ('HR_ADMIN', 'leave:update'),
  ('HR_ADMIN', 'leave:decide'),
  ('HR_ADMIN', 'leave:delete'),
  ('HR_ADMIN', 'payroll:read'),
  ('HR_ADMIN', 'payroll:print_slip'),
  ('HR_ADMIN', 'users:manage'),
  ('HR_ADMIN', 'audit:read'),

  -- FINANCE (penuh Modul 2 Penggajian; read-only SDM & Absensi; self-service clock & izin sendiri)
  ('FINANCE', 'dashboard:view'),
  ('FINANCE', 'company:read'),
  ('FINANCE', 'employees:read'),
  ('FINANCE', 'attendance:read'),
  ('FINANCE', 'attendance:clock'),
  ('FINANCE', 'leave:read'),
  ('FINANCE', 'leave:create'),
  ('FINANCE', 'leave:update'),
  ('FINANCE', 'leave:delete'),
  ('FINANCE', 'payroll:read'),
  ('FINANCE', 'payroll:update_comp'),
  ('FINANCE', 'payroll:update_status'),
  ('FINANCE', 'payroll:process_all'),
  ('FINANCE', 'payroll:export_csv'),
  ('FINANCE', 'payroll:print_slip'),

  -- EMPLOYEE (Self-Service / SELF)
  ('EMPLOYEE', 'dashboard:view'),
  ('EMPLOYEE', 'company:read'),
  ('EMPLOYEE', 'employees:read'),
  ('EMPLOYEE', 'attendance:read'),
  ('EMPLOYEE', 'attendance:clock'),
  ('EMPLOYEE', 'leave:read'),
  ('EMPLOYEE', 'leave:create'),
  ('EMPLOYEE', 'leave:update'),
  ('EMPLOYEE', 'leave:delete'),
  ('EMPLOYEE', 'payroll:read'),
  ('EMPLOYEE', 'payroll:print_slip');
