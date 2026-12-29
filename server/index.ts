import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import { z } from 'zod'
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  hashPassword,
  requireAuth,
  requirePermission,
  setSessionCookie,
  verifyPassword,
  writeAuditLog,
  type RoleCode,
} from './auth.ts'
import { DB_NAME, pool } from './db.ts'

dotenv.config()

const app = express()
const API_PORT = Number(process.env.API_PORT) || 3001
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  : null

app.set('trust proxy', 1)
app.use(
  cors({
    origin: allowedOrigins && allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  }),
)
app.use(express.json())

const DEPARTMENTS = [
  'Warehouse & Logistics',
  'Teknologi Informasi',
  'Human Resources & GA',
  'Finance & Accounting',
  'Sales & Operations',
] as const

const EMPLOYMENT_STATUSES = ['Tetap (PKWTT)', 'Kontrak (PKWT)'] as const
const PAYROLL_STATUSES = ['Draft', 'Terverifikasi', 'Dibayarkan'] as const
const LEAVE_TYPES = ['Lembur Operasional', 'Cuti Tahunan'] as const
const ROLE_CODES: readonly RoleCode[] = ['HR_ADMIN', 'FINANCE', 'EMPLOYEE']

const AVATAR_TINTS = [
  { bg: '#EFEFFD', text: '#5B4CE6' },
  { bg: '#E7F8F2', text: '#0F766E' },
  { bg: '#E8F4FD', text: '#0369A1' },
  { bg: '#FEF4E4', text: '#B45309' },
  { bg: '#FDECEF', text: '#BE123C' },
] as const

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
})

const userCreateSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(8).max(120),
  roleCode: z.enum(ROLE_CODES),
  empId: z.string().trim().min(1).nullable().optional(),
  isActive: z.boolean().default(true),
})

const userUpdateSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(8).max(120).optional(),
  roleCode: z.enum(ROLE_CODES),
  empId: z.string().trim().min(1).nullable().optional(),
  isActive: z.boolean(),
})

const companySchema = z.object({
  name: z.string().trim().min(2).max(160),
  address: z.string().trim().min(2).max(300),
  npwp: z.string().trim().min(3).max(40),
  period: z.string().trim().min(2).max(60),
  workDays: z.coerce.number().int().min(1).max(31),
})

const employeeCreateSchema = z.object({
  id: z.string().trim().min(3).max(32).optional(),
  name: z.string().trim().min(2).max(120),
  role: z.string().trim().min(2).max(120),
  department: z.enum(DEPARTMENTS),
  status: z.enum(EMPLOYMENT_STATUSES),
  joinDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  email: z.string().trim().email().optional(),
  baseSalary: z.coerce.number().int().min(0).max(500_000_000),
  fixedAllowance: z.coerce.number().int().min(0).max(200_000_000).default(0),
  dailyMealTransport: z.coerce.number().int().min(0).max(10_000_000).default(60000),
  leaveQuota: z.coerce.number().int().min(0).max(60).default(12),
})

const employeeUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  role: z.string().trim().min(2).max(120),
  department: z.enum(DEPARTMENTS),
  status: z.enum(EMPLOYMENT_STATUSES),
  joinDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  email: z.string().trim().email(),
  baseSalary: z.coerce.number().int().min(0).max(500_000_000),
  fixedAllowance: z.coerce.number().int().min(0).max(200_000_000),
  dailyMealTransport: z.coerce.number().int().min(0).max(10_000_000),
  leaveQuota: z.coerce.number().int().min(0).max(60),
  payrollStatus: z.enum(PAYROLL_STATUSES).optional(),
})

const attendanceUpdateSchema = z.object({
  present: z.coerce.number().int().min(0).max(31),
  late: z.coerce.number().int().min(0).max(31),
  leave: z.coerce.number().int().min(0).max(31),
  sick: z.coerce.number().int().min(0).max(31),
  alpha: z.coerce.number().int().min(0).max(31),
  overtimeHours: z.coerce.number().int().min(0).max(200),
  todayIn: z.string().trim().min(1).max(16).optional(),
  todayOut: z.string().trim().min(1).max(16).optional(),
  method: z.string().trim().min(2).max(80).optional(),
})

const leaveCreateSchema = z.object({
  empId: z.string().trim().min(1),
  type: z.enum(LEAVE_TYPES),
  dateRange: z.string().trim().min(2).max(80),
  amount: z.coerce.number().int().min(1).max(31),
  reason: z.string().trim().min(2).max(400),
})

const leaveDecisionSchema = z.object({
  approved: z.boolean(),
})

const payrollStatusSchema = z.object({
  payrollStatus: z.enum(PAYROLL_STATUSES),
})

const compensationUpdateSchema = z.object({
  baseSalary: z.coerce.number().int().min(0).max(500_000_000),
  fixedAllowance: z.coerce.number().int().min(0).max(200_000_000),
  dailyMealTransport: z.coerce.number().int().min(0).max(10_000_000),
  payrollStatus: z.enum(PAYROLL_STATUSES),
})

const processAllPayrollSchema = z.object({
  department: z.union([z.literal('ALL'), z.enum(DEPARTMENTS)]).default('ALL'),
})

function mapCompany(row: Record<string, unknown>) {
  return {
    name: String(row.name),
    address: String(row.address),
    npwp: String(row.npwp),
    period: String(row.period),
    workDays: Number(row.work_days),
  }
}

function mapEmployee(row: Record<string, unknown>) {
  const joinVal = row.join_date
  const joinDate =
    joinVal instanceof Date
      ? joinVal.toISOString().slice(0, 10)
      : String(joinVal).slice(0, 10)

  return {
    id: String(row.id),
    name: String(row.name),
    role: String(row.role),
    department: String(row.department),
    status: String(row.status),
    joinDate,
    email: String(row.email),
    baseSalary: Number(row.base_salary),
    fixedAllowance: Number(row.fixed_allowance),
    dailyMealTransport: Number(row.daily_meal_transport),
    leaveQuota: Number(row.leave_quota),
    payrollStatus: String(row.payroll_status),
    avatarTint: {
      bg: String(row.avatar_bg),
      text: String(row.avatar_text),
    },
  }
}

function mapAttendance(row: Record<string, unknown>) {
  return {
    empId: String(row.emp_id),
    present: Number(row.present),
    late: Number(row.late),
    leave: Number(row.leave_days),
    sick: Number(row.sick),
    alpha: Number(row.alpha),
    overtimeHours: Number(row.overtime_hours),
    todayIn: String(row.today_in),
    todayOut: String(row.today_out),
    method: String(row.method),
  }
}

function mapLeaveRequest(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    empId: String(row.emp_id),
    type: String(row.type),
    dateRange: String(row.date_range),
    amount: Number(row.amount),
    reason: String(row.reason),
    status: String(row.status),
  }
}

function mapManagedUser(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    email: String(row.email),
    fullName: String(row.full_name),
    roleCode: String(row.role_code),
    roleLabel: String(row.role_label),
    dataScope: String(row.data_scope),
    empId: row.emp_id ? String(row.emp_id) : null,
    employeeName: row.employee_name ? String(row.employee_name) : null,
    isActive: Boolean(row.is_active),
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  }
}

function mapAuditLog(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    actorUserId: row.actor_user_id ? String(row.actor_user_id) : null,
    actorEmail: row.actor_email ? String(row.actor_email) : null,
    actorRole: row.actor_role ? String(row.actor_role) : null,
    action: String(row.action),
    resource: String(row.resource),
    targetId: row.target_id ? String(row.target_id) : null,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  }
}

const ID_DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

function mapDailyLog(row: Record<string, unknown>) {
  const rawDate = row.log_date
  const d = rawDate instanceof Date ? rawDate : new Date(String(rawDate))
  const iso = d.toISOString().slice(0, 10)
  const day = ID_DAY_SHORT[d.getDay()] ?? 'Sen'
  const dateLabel = d.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  return {
    logDate: iso,
    day,
    dateLabel,
    activeStaff: Number(row.emp_count),
    overtimeHours: Number(row.overtime_hours),
    loadPct: Number(row.load_pct),
    totalHours: Number(row.total_hours),
  }
}

function getPgErrorMessage(err: unknown): { status: number; message: string } {
  const pgErr = err as { code?: string; message?: string }
  if (pgErr?.code === '23505') {
    return {
      status: 409,
      message: 'Data duplikat: NIP, email, atau tautan karyawan sudah digunakan.',
    }
  }
  if (pgErr?.code === '23503') {
    return {
      status: 400,
      message: 'Referensi data (karyawan/role) tidak ditemukan di database.',
    }
  }
  if (pgErr?.code === '23514') {
    return {
      status: 400,
      message: 'Nilai input melanggar aturan validasi database.',
    }
  }
  if (pgErr?.code === 'ECONNREFUSED') {
    return {
      status: 503,
      message:
        'Tidak dapat terhubung ke layanan PostgreSQL. Pastikan service postgresql-x64-18 berjalan dan .env sudah sesuai.',
    }
  }
  if (pgErr?.code === '28P01') {
    return {
      status: 503,
      message: 'Autentikasi PostgreSQL gagal. Periksa PGUSER & PGPASSWORD di file .env.',
    }
  }
  if (pgErr?.code === '3D000' || pgErr?.code === '42P01') {
    return {
      status: 503,
      message: `Skema database "${DB_NAME}" belum lengkap. Jalankan "npm run db:init" terlebih dahulu.`,
    }
  }
  return {
    status: 500,
    message: pgErr?.message || 'Terjadi kesalahan pada server database.',
  }
}

function handleError(res: express.Response, err: unknown) {
  if (err instanceof z.ZodError) {
    res.status(400).json({
      error: err.issues[0]?.message || 'Input tidak valid.',
      issues: err.issues,
    })
    return
  }
  const mapped = getPgErrorMessage(err)
  res.status(mapped.status).json({ error: mapped.message })
}

async function generateNextId(
  client: { query: (sql: string) => Promise<{ rows: Record<string, unknown>[] }> },
  table: 'employees' | 'leave_requests' | 'users',
  prefix: string,
): Promise<string> {
  const res = await client.query(`SELECT id FROM ${table}`)
  let maxSeq = 0
  for (const row of res.rows) {
    const m = String(row.id).match(/(\d+)$/)
    if (m) {
      const n = Number(m[1])
      if (n > maxSeq) maxSeq = n
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`
}

async function refreshTodayDailyLog(client: {
  query: (
    sql: string,
    params?: unknown[],
  ) => Promise<{ rows: Record<string, unknown>[] }>
}) {
  const agg = await client.query(`
    SELECT
      COUNT(*)::int AS total_emp,
      COUNT(*) FILTER (WHERE today_in <> '-')::int AS active_emp,
      COALESCE(SUM(overtime_hours), 0)::int AS total_ot
    FROM attendance_records
  `)
  const row = agg.rows[0]
  const totalEmp = Number(row?.total_emp ?? 0)
  if (totalEmp === 0) return

  const activeEmp = Number(row?.active_emp ?? 0)
  const totalOt = Number(row?.total_ot ?? 0)
  const loadPct = Math.min(100, Math.round((activeEmp / totalEmp) * 100))
  const totalHours = activeEmp * 8 + totalOt

  await client.query(
    `
    INSERT INTO daily_attendance_logs (log_date, emp_count, overtime_hours, load_pct, total_hours, updated_at)
    VALUES (CURRENT_DATE, $1, $2, $3, $4, NOW())
    ON CONFLICT (log_date) DO UPDATE SET
      emp_count = EXCLUDED.emp_count,
      overtime_hours = EXCLUDED.overtime_hours,
      load_pct = EXCLUDED.load_pct,
      total_hours = EXCLUDED.total_hours,
      updated_at = NOW()
    `,
    [activeEmp, totalOt, loadPct, totalHours],
  )
}

/* ==================== PUBLIC & AUTH ROUTES ==================== */

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1')
    const userCountRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM users')
    res.json({
      ok: true,
      database: DB_NAME,
      hasUsers: Number(userCountRes.rows[0]?.cnt ?? 0) > 0,
    })
  } catch (err) {
    handleError(res, err)
  }
})

app.post('/api/auth/login', async (req, res) => {
  try {
    const parsed = loginSchema.parse(req.body)
    const email = parsed.email.toLowerCase()

    const userRes = await pool.query(
      `
      SELECT u.*, r.label AS role_label, r.data_scope
      FROM users u
      JOIN roles r ON r.code = u.role_code
      WHERE LOWER(u.email) = $1
      `,
      [email],
    )

    if (userRes.rowCount === 0) {
      res.status(401).json({ error: 'Email atau password tidak sesuai.' })
      return
    }

    const row = userRes.rows[0]
    if (!row.is_active) {
      res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan oleh HR Admin.' })
      return
    }

    const valid = verifyPassword(parsed.password, String(row.password_hash))
    if (!valid) {
      res.status(401).json({ error: 'Email atau password tidak sesuai.' })
      return
    }

    const token = await createSession(String(row.id))
    setSessionCookie(res, token)

    const roleCode = String(row.role_code) as RoleCode
    const permsRes = await pool.query(
      'SELECT permission_code FROM role_permissions WHERE role_code = $1 ORDER BY permission_code ASC',
      [roleCode],
    )
    const authUser = {
      id: String(row.id),
      email: String(row.email),
      fullName: String(row.full_name),
      roleCode,
      roleLabel: String(row.role_label),
      dataScope: String(row.data_scope) as 'ALL' | 'SELF',
      empId: row.emp_id ? String(row.emp_id) : null,
      isActive: Boolean(row.is_active),
      permissions: permsRes.rows.map((r) => String(r.permission_code)),
    }

    await writeAuditLog(authUser, 'LOGIN', 'auth', authUser.id, { email: authUser.email })
    res.json({ user: authUser })
  } catch (err) {
    handleError(res, err)
  }
})

app.post('/api/auth/logout', async (req, res) => {
  try {
    const cookieHeader = req.headers.cookie || ''
    const match = cookieHeader
      .split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith('nusahris_session='))
    const token = match ? decodeURIComponent(match.split('=')[1] ?? '') : undefined
    await deleteSession(token)
    clearSessionCookie(res)
    res.json({ ok: true })
  } catch (err) {
    handleError(res, err)
  }
})

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.authUser })
})

/* ==================== SCOPED BOOTSTRAP ==================== */

app.get('/api/bootstrap', requireAuth, async (req, res) => {
  try {
    const user = req.authUser!
    const isSelfOnly = user.dataScope === 'SELF'

    const companyRes = await pool.query('SELECT * FROM company_settings WHERE id = 1')
    const company = companyRes.rows[0]
      ? mapCompany(companyRes.rows[0])
      : {
          name: 'PT Nusantara Distribusi Mandiri',
          address: '-',
          npwp: '-',
          period: 'Desember 2026',
          workDays: 22,
        }

    if (isSelfOnly) {
      if (!user.empId) {
        res.json({
          database: DB_NAME,
          company,
          employees: [],
          attendance: [],
          leaveRequests: [],
          dailyAttendanceLoad: [],
        })
        return
      }

      const [empRes, attRes, leaveRes, dailyRes] = await Promise.all([
        pool.query('SELECT * FROM employees WHERE id = $1', [user.empId]),
        pool.query('SELECT * FROM attendance_records WHERE emp_id = $1', [user.empId]),
        pool.query(
          'SELECT * FROM leave_requests WHERE emp_id = $1 ORDER BY created_at DESC, id DESC',
          [user.empId],
        ),
        pool.query('SELECT * FROM daily_attendance_logs ORDER BY log_date DESC LIMIT 6'),
      ])

      res.json({
        database: DB_NAME,
        company,
        employees: empRes.rows.map(mapEmployee),
        attendance: attRes.rows.map(mapAttendance),
        leaveRequests: leaveRes.rows.map(mapLeaveRequest),
        dailyAttendanceLoad: dailyRes.rows.reverse().map(mapDailyLog),
      })
      return
    }

    const [empRes, attRes, leaveRes, dailyRes] = await Promise.all([
      pool.query('SELECT * FROM employees ORDER BY created_at ASC, id ASC'),
      pool.query('SELECT * FROM attendance_records ORDER BY emp_id ASC'),
      pool.query('SELECT * FROM leave_requests ORDER BY created_at DESC, id DESC'),
      pool.query('SELECT * FROM daily_attendance_logs ORDER BY log_date DESC LIMIT 6'),
    ])

    res.json({
      database: DB_NAME,
      company,
      employees: empRes.rows.map(mapEmployee),
      attendance: attRes.rows.map(mapAttendance),
      leaveRequests: leaveRes.rows.map(mapLeaveRequest),
      dailyAttendanceLoad: dailyRes.rows.reverse().map(mapDailyLog),
    })
  } catch (err) {
    handleError(res, err)
  }
})

/* ==================== COMPANY SETTINGS ==================== */

app.put(
  '/api/company',
  requireAuth,
  requirePermission('company:update'),
  async (req, res) => {
    try {
      const parsed = companySchema.parse(req.body)
      const result = await pool.query(
        `
        INSERT INTO company_settings (id, name, address, npwp, period, work_days, updated_at)
        VALUES (1, $1, $2, $3, $4, $5, NOW())
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          address = EXCLUDED.address,
          npwp = EXCLUDED.npwp,
          period = EXCLUDED.period,
          work_days = EXCLUDED.work_days,
          updated_at = NOW()
        RETURNING *
        `,
        [parsed.name, parsed.address, parsed.npwp, parsed.period, parsed.workDays],
      )
      await writeAuditLog(req.authUser, 'UPDATE', 'company_settings', '1', parsed)
      res.json(mapCompany(result.rows[0]))
    } catch (err) {
      handleError(res, err)
    }
  },
)

/* ==================== EMPLOYEES CRUD ==================== */

app.get(
  '/api/employees',
  requireAuth,
  requirePermission('employees:read'),
  async (req, res) => {
    try {
      const user = req.authUser!
      const result =
        user.dataScope === 'SELF'
          ? user.empId
            ? await pool.query('SELECT * FROM employees WHERE id = $1', [user.empId])
            : { rows: [] }
          : await pool.query('SELECT * FROM employees ORDER BY created_at ASC, id ASC')
      res.json(result.rows.map(mapEmployee))
    } catch (err) {
      handleError(res, err)
    }
  },
)

app.post(
  '/api/employees',
  requireAuth,
  requirePermission('employees:create'),
  async (req, res) => {
    const client = await pool.connect()
    try {
      const parsed = employeeCreateSchema.parse(req.body)
      await client.query('BEGIN')

      const year = new Date().getFullYear()
      const id =
        parsed.id || (await generateNextId(client, 'employees', `EMP-${year}-`))
      const slug = parsed.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '')
      const email =
        parsed.email || `${slug || id.toLowerCase()}@nusadistribusi.co.id`
      const joinDate = parsed.joinDate || new Date().toISOString().slice(0, 10)

      const countRes = await client.query('SELECT COUNT(*)::int AS cnt FROM employees')
      const tint =
        AVATAR_TINTS[Number(countRes.rows[0]?.cnt ?? 0) % AVATAR_TINTS.length]

      const empRes = await client.query(
        `
        INSERT INTO employees (
          id, name, role, department, status, join_date, email,
          base_salary, fixed_allowance, daily_meal_transport, leave_quota,
          payroll_status, avatar_bg, avatar_text
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'Draft', $12, $13)
        RETURNING *
        `,
        [
          id,
          parsed.name,
          parsed.role,
          parsed.department,
          parsed.status,
          joinDate,
          email,
          parsed.baseSalary,
          parsed.fixedAllowance,
          parsed.dailyMealTransport,
          parsed.leaveQuota,
          tint.bg,
          tint.text,
        ],
      )

      const attRes = await client.query(
        `
        INSERT INTO attendance_records (emp_id, present, late, leave_days, sick, alpha, overtime_hours, today_in, today_out, method)
        VALUES ($1, 0, 0, 0, 0, 0, 0, '-', '-', 'Web Geo-Tagging')
        RETURNING *
        `,
        [id],
      )

      await client.query('COMMIT')
      await writeAuditLog(req.authUser, 'CREATE', 'employees', id, {
        name: parsed.name,
        department: parsed.department,
      })
      res.status(201).json({
        employee: mapEmployee(empRes.rows[0]),
        attendance: mapAttendance(attRes.rows[0]),
      })
    } catch (err) {
      await client.query('ROLLBACK')
      handleError(res, err)
    } finally {
      client.release()
    }
  },
)

app.put(
  '/api/employees/:id',
  requireAuth,
  requirePermission('employees:update'),
  async (req, res) => {
    try {
      const parsed = employeeUpdateSchema.parse(req.body)
      // Strict SoD: HR_ADMIN tidak mengubah payroll_status lewat endpoint Master SDM
      const result = await pool.query(
        `
        UPDATE employees SET
          name = $2,
          role = $3,
          department = $4,
          status = $5,
          join_date = $6,
          email = $7,
          base_salary = $8,
          fixed_allowance = $9,
          daily_meal_transport = $10,
          leave_quota = $11,
          updated_at = NOW()
        WHERE id = $1
        RETURNING *
        `,
        [
          req.params.id,
          parsed.name,
          parsed.role,
          parsed.department,
          parsed.status,
          parsed.joinDate,
          parsed.email,
          parsed.baseSalary,
          parsed.fixedAllowance,
          parsed.dailyMealTransport,
          parsed.leaveQuota,
        ],
      )

      if (result.rowCount === 0) {
        res.status(404).json({ error: 'Karyawan tidak ditemukan.' })
        return
      }
      await writeAuditLog(req.authUser, 'UPDATE', 'employees', String(req.params.id), {
        name: parsed.name,
        department: parsed.department,
      })
      res.json(mapEmployee(result.rows[0]))
    } catch (err) {
      handleError(res, err)
    }
  },
)

app.delete(
  '/api/employees/:id',
  requireAuth,
  requirePermission('employees:delete'),
  async (req, res) => {
    if (req.authUser?.empId && req.authUser.empId === req.params.id) {
      res.status(400).json({
        error: 'Anda tidak dapat menghapus data karyawan yang terhubung dengan akun Anda sendiri.',
      })
      return
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const del = await client.query(
        'DELETE FROM employees WHERE id = $1 RETURNING id, name',
        [req.params.id],
      )
      if (del.rowCount === 0) {
        await client.query('ROLLBACK')
        res.status(404).json({ error: 'Karyawan tidak ditemukan.' })
        return
      }
      await refreshTodayDailyLog(client)
      await client.query('COMMIT')
      await writeAuditLog(req.authUser, 'DELETE', 'employees', String(del.rows[0].id), {
        name: String(del.rows[0].name),
      })
      res.json({
        deleted: true,
        id: String(del.rows[0].id),
        name: String(del.rows[0].name),
      })
    } catch (err) {
      await client.query('ROLLBACK')
      handleError(res, err)
    } finally {
      client.release()
    }
  },
)

/* ==================== ATTENDANCE CRUD ==================== */

app.get(
  '/api/attendance',
  requireAuth,
  requirePermission('attendance:read'),
  async (req, res) => {
    try {
      const user = req.authUser!
      const result =
        user.dataScope === 'SELF'
          ? user.empId
            ? await pool.query('SELECT * FROM attendance_records WHERE emp_id = $1', [
                user.empId,
              ])
            : { rows: [] }
          : await pool.query('SELECT * FROM attendance_records ORDER BY emp_id ASC')
      res.json(result.rows.map(mapAttendance))
    } catch (err) {
      handleError(res, err)
    }
  },
)

app.put(
  '/api/attendance/:empId',
  requireAuth,
  requirePermission('attendance:update'),
  async (req, res) => {
    const client = await pool.connect()
    try {
      const parsed = attendanceUpdateSchema.parse(req.body)
      await client.query('BEGIN')

      const result = await client.query(
        `
        UPDATE attendance_records SET
          present = $2,
          late = $3,
          leave_days = $4,
          sick = $5,
          alpha = $6,
          overtime_hours = $7,
          today_in = COALESCE($8, today_in),
          today_out = COALESCE($9, today_out),
          method = COALESCE($10, method),
          updated_at = NOW()
        WHERE emp_id = $1
        RETURNING *
        `,
        [
          req.params.empId,
          parsed.present,
          parsed.late,
          parsed.leave,
          parsed.sick,
          parsed.alpha,
          parsed.overtimeHours,
          parsed.todayIn ?? null,
          parsed.todayOut ?? null,
          parsed.method ?? null,
        ],
      )

      if (result.rowCount === 0) {
        await client.query('ROLLBACK')
        res.status(404).json({ error: 'Data absensi karyawan tidak ditemukan.' })
        return
      }

      await refreshTodayDailyLog(client)
      await client.query('COMMIT')
      await writeAuditLog(
        req.authUser,
        'UPDATE',
        'attendance_records',
        String(req.params.empId),
        {
          present: parsed.present,
          late: parsed.late,
          alpha: parsed.alpha,
          overtimeHours: parsed.overtimeHours,
        },
      )
      res.json(mapAttendance(result.rows[0]))
    } catch (err) {
      await client.query('ROLLBACK')
      handleError(res, err)
    } finally {
      client.release()
    }
  },
)

app.post(
  '/api/attendance/:empId/clock',
  requireAuth,
  requirePermission('attendance:clock'),
  async (req, res) => {
    const user = req.authUser!
    if (!user.empId) {
      res.status(403).json({
        error: 'Akun Anda belum ditautkan ke NIP karyawan. Hubungi HR Admin untuk menautkan akun.',
      })
      return
    }
    if (req.params.empId !== user.empId) {
      res.status(403).json({
        error: 'Akses ditolak: Clock-In/Out hanya diperbolehkan untuk akun karyawan Anda sendiri.',
      })
      return
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const curRes = await client.query(
        'SELECT * FROM attendance_records WHERE emp_id = $1',
        [req.params.empId],
      )
      if (curRes.rowCount === 0) {
        await client.query('ROLLBACK')
        res.status(404).json({ error: 'Data absensi karyawan tidak ditemukan.' })
        return
      }

      const cur = curRes.rows[0]
      const now = new Date()
      const hhmm =
        String(now.getHours()).padStart(2, '0') +
        ':' +
        String(now.getMinutes()).padStart(2, '0')

      let mode: 'in' | 'out' | 'update' = 'in'
      let nextIn = String(cur.today_in)
      let nextOut = String(cur.today_out)
      let nextPresent = Number(cur.present)

      if (nextIn === '-') {
        mode = 'in'
        nextIn = hhmm
        nextPresent = Math.min(31, nextPresent + 1)
      } else if (nextOut === '-') {
        mode = 'out'
        nextOut = hhmm
      } else {
        mode = 'update'
        nextOut = hhmm
      }

      const upd = await client.query(
        `
        UPDATE attendance_records SET
          today_in = $2,
          today_out = $3,
          present = $4,
          updated_at = NOW()
        WHERE emp_id = $1
        RETURNING *
        `,
        [req.params.empId, nextIn, nextOut, nextPresent],
      )

      await refreshTodayDailyLog(client)
      await client.query('COMMIT')
      await writeAuditLog(
        user,
        mode === 'in' ? 'CLOCK_IN' : 'CLOCK_OUT',
        'attendance_records',
        String(req.params.empId),
        { time: hhmm },
      )
      res.json({ mode, time: hhmm, attendance: mapAttendance(upd.rows[0]) })
    } catch (err) {
      await client.query('ROLLBACK')
      handleError(res, err)
    } finally {
      client.release()
    }
  },
)

app.post(
  '/api/attendance/:empId/reset',
  requireAuth,
  requirePermission('attendance:reset'),
  async (req, res) => {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const upd = await client.query(
        `
        UPDATE attendance_records SET
          present = 0,
          late = 0,
          leave_days = 0,
          sick = 0,
          alpha = 0,
          overtime_hours = 0,
          today_in = '-',
          today_out = '-',
          updated_at = NOW()
        WHERE emp_id = $1
        RETURNING *
        `,
        [req.params.empId],
      )
      if (upd.rowCount === 0) {
        await client.query('ROLLBACK')
        res.status(404).json({ error: 'Data absensi karyawan tidak ditemukan.' })
        return
      }
      await refreshTodayDailyLog(client)
      await client.query('COMMIT')
      await writeAuditLog(
        req.authUser,
        'RESET',
        'attendance_records',
        String(req.params.empId),
      )
      res.json(mapAttendance(upd.rows[0]))
    } catch (err) {
      await client.query('ROLLBACK')
      handleError(res, err)
    } finally {
      client.release()
    }
  },
)

/* ==================== LEAVE & OVERTIME CRUD ==================== */

app.get(
  '/api/leave-requests',
  requireAuth,
  requirePermission('leave:read'),
  async (req, res) => {
    try {
      const user = req.authUser!
      const result =
        user.dataScope === 'SELF'
          ? user.empId
            ? await pool.query(
                'SELECT * FROM leave_requests WHERE emp_id = $1 ORDER BY created_at DESC, id DESC',
                [user.empId],
              )
            : { rows: [] }
          : await pool.query(
              'SELECT * FROM leave_requests ORDER BY created_at DESC, id DESC',
            )
      res.json(result.rows.map(mapLeaveRequest))
    } catch (err) {
      handleError(res, err)
    }
  },
)

app.post(
  '/api/leave-requests',
  requireAuth,
  requirePermission('leave:create'),
  async (req, res) => {
    const user = req.authUser!
    const client = await pool.connect()
    try {
      const parsed = leaveCreateSchema.parse(req.body)
      let targetEmpId = parsed.empId

      if (user.roleCode !== 'HR_ADMIN') {
        if (!user.empId) {
          res.status(403).json({
            error: 'Akun Anda belum ditautkan ke data karyawan. Hubungi HR Admin.',
          })
          return
        }
        if (parsed.empId !== user.empId) {
          res.status(403).json({
            error: 'Akses ditolak: Anda hanya dapat mengajukan cuti/lembur untuk diri sendiri.',
          })
          return
        }
        targetEmpId = user.empId
      }

      await client.query('BEGIN')
      const id = await generateNextId(client, 'leave_requests', 'REQ-')
      const result = await client.query(
        `
        INSERT INTO leave_requests (id, emp_id, type, date_range, amount, reason, status)
        VALUES ($1, $2, $3, $4, $5, $6, 'Menunggu')
        RETURNING *
        `,
        [id, targetEmpId, parsed.type, parsed.dateRange, parsed.amount, parsed.reason],
      )
      await client.query('COMMIT')
      await writeAuditLog(user, 'CREATE', 'leave_requests', id, {
        empId: targetEmpId,
        type: parsed.type,
        amount: parsed.amount,
      })
      res.status(201).json(mapLeaveRequest(result.rows[0]))
    } catch (err) {
      await client.query('ROLLBACK')
      handleError(res, err)
    } finally {
      client.release()
    }
  },
)

app.put(
  '/api/leave-requests/:id',
  requireAuth,
  requirePermission('leave:update'),
  async (req, res) => {
    const user = req.authUser!
    try {
      const parsed = leaveCreateSchema.parse(req.body)
      const cur = await pool.query('SELECT * FROM leave_requests WHERE id = $1', [
        req.params.id,
      ])
      if (cur.rowCount === 0) {
        res.status(404).json({ error: 'Pengajuan tidak ditemukan.' })
        return
      }
      const existing = cur.rows[0]
      if (existing.status !== 'Menunggu') {
        res.status(400).json({
          error: 'Hanya pengajuan berstatus Menunggu yang dapat diubah.',
        })
        return
      }
      if (user.roleCode !== 'HR_ADMIN' && String(existing.emp_id) !== user.empId) {
        res.status(403).json({
          error: 'Akses ditolak: Anda hanya dapat mengubah pengajuan milik sendiri.',
        })
        return
      }

      const targetEmpId =
        user.roleCode === 'HR_ADMIN' ? parsed.empId : String(existing.emp_id)

      const upd = await pool.query(
        `
        UPDATE leave_requests SET
          emp_id = $2,
          type = $3,
          date_range = $4,
          amount = $5,
          reason = $6,
          updated_at = NOW()
        WHERE id = $1
        RETURNING *
        `,
        [
          req.params.id,
          targetEmpId,
          parsed.type,
          parsed.dateRange,
          parsed.amount,
          parsed.reason,
        ],
      )
      await writeAuditLog(user, 'UPDATE', 'leave_requests', String(req.params.id), {
        type: parsed.type,
        amount: parsed.amount,
      })
      res.json(mapLeaveRequest(upd.rows[0]))
    } catch (err) {
      handleError(res, err)
    }
  },
)

app.patch(
  '/api/leave-requests/:id/decision',
  requireAuth,
  requirePermission('leave:decide'),
  async (req, res) => {
    const user = req.authUser!
    const client = await pool.connect()
    try {
      const { approved } = leaveDecisionSchema.parse(req.body)
      await client.query('BEGIN')

      const curRes = await client.query(
        'SELECT * FROM leave_requests WHERE id = $1 FOR UPDATE',
        [req.params.id],
      )
      if (curRes.rowCount === 0) {
        await client.query('ROLLBACK')
        res.status(404).json({ error: 'Pengajuan tidak ditemukan.' })
        return
      }

      const row = curRes.rows[0]
      if (user.empId && String(row.emp_id) === user.empId) {
        await client.query('ROLLBACK')
        res.status(403).json({
          error: 'Aturan Separation of Duties: Anda tidak dapat menyetujui/menolak pengajuan milik sendiri.',
        })
        return
      }

      if (row.status !== 'Menunggu') {
        await client.query('ROLLBACK')
        res.status(400).json({ error: 'Pengajuan ini sudah diproses sebelumnya.' })
        return
      }

      const nextStatus = approved ? 'Disetujui' : 'Ditolak'
      const updReq = await client.query(
        'UPDATE leave_requests SET status = $2, updated_at = NOW() WHERE id = $1 RETURNING *',
        [req.params.id, nextStatus],
      )

      if (approved) {
        const amount = Number(row.amount)
        const empId = String(row.emp_id)
        if (String(row.type) === 'Lembur Operasional') {
          await client.query(
            `
            UPDATE attendance_records
            SET overtime_hours = overtime_hours + $2, updated_at = NOW()
            WHERE emp_id = $1
            `,
            [empId, amount],
          )
        } else {
          await client.query(
            `
            UPDATE attendance_records
            SET leave_days = leave_days + $2, updated_at = NOW()
            WHERE emp_id = $1
            `,
            [empId, amount],
          )
          await client.query(
            `
            UPDATE employees
            SET leave_quota = GREATEST(0, leave_quota - $2), updated_at = NOW()
            WHERE id = $1
            `,
            [empId, amount],
          )
        }
        await refreshTodayDailyLog(client)
      }

      await client.query('COMMIT')
      await writeAuditLog(
        user,
        approved ? 'APPROVE' : 'REJECT',
        'leave_requests',
        String(req.params.id),
        { empId: String(row.emp_id), type: String(row.type), amount: Number(row.amount) },
      )
      res.json(mapLeaveRequest(updReq.rows[0]))
    } catch (err) {
      await client.query('ROLLBACK')
      handleError(res, err)
    } finally {
      client.release()
    }
  },
)

app.delete(
  '/api/leave-requests/:id',
  requireAuth,
  requirePermission('leave:delete'),
  async (req, res) => {
    const user = req.authUser!
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const curRes = await client.query(
        'SELECT * FROM leave_requests WHERE id = $1 FOR UPDATE',
        [req.params.id],
      )
      if (curRes.rowCount === 0) {
        await client.query('ROLLBACK')
        res.status(404).json({ error: 'Pengajuan tidak ditemukan.' })
        return
      }

      const row = curRes.rows[0]
      if (user.roleCode !== 'HR_ADMIN') {
        if (String(row.emp_id) !== user.empId) {
          await client.query('ROLLBACK')
          res.status(403).json({
            error: 'Akses ditolak: Anda hanya dapat menghapus pengajuan milik sendiri.',
          })
          return
        }
        if (row.status !== 'Menunggu') {
          await client.query('ROLLBACK')
          res.status(403).json({
            error: 'Pengajuan yang sudah diproses hanya dapat dihapus oleh HR Admin.',
          })
          return
        }
      }

      if (row.status === 'Disetujui') {
        const amount = Number(row.amount)
        const empId = String(row.emp_id)
        if (String(row.type) === 'Lembur Operasional') {
          await client.query(
            `
            UPDATE attendance_records
            SET overtime_hours = GREATEST(0, overtime_hours - $2), updated_at = NOW()
            WHERE emp_id = $1
            `,
            [empId, amount],
          )
        } else {
          await client.query(
            `
            UPDATE attendance_records
            SET leave_days = GREATEST(0, leave_days - $2), updated_at = NOW()
            WHERE emp_id = $1
            `,
            [empId, amount],
          )
          await client.query(
            `
            UPDATE employees
            SET leave_quota = leave_quota + $2, updated_at = NOW()
            WHERE id = $1
            `,
            [empId, amount],
          )
        }
      }

      await client.query('DELETE FROM leave_requests WHERE id = $1', [req.params.id])
      await refreshTodayDailyLog(client)
      await client.query('COMMIT')
      await writeAuditLog(user, 'DELETE', 'leave_requests', String(req.params.id), {
        empId: String(row.emp_id),
        previousStatus: String(row.status),
      })
      res.json({ deleted: true, id: req.params.id })
    } catch (err) {
      await client.query('ROLLBACK')
      handleError(res, err)
    } finally {
      client.release()
    }
  },
)

/* ==================== PAYROLL CRUD ==================== */

app.patch(
  '/api/payroll/:empId/status',
  requireAuth,
  requirePermission('payroll:update_status'),
  async (req, res) => {
    try {
      const parsed = payrollStatusSchema.parse(req.body)
      const prevRes = await pool.query(
        'SELECT payroll_status FROM employees WHERE id = $1',
        [req.params.empId],
      )
      if (prevRes.rowCount === 0) {
        res.status(404).json({ error: 'Karyawan tidak ditemukan.' })
        return
      }
      const prevStatus = String(prevRes.rows[0].payroll_status)

      const result = await pool.query(
        `
        UPDATE employees
        SET payroll_status = $2, updated_at = NOW()
        WHERE id = $1
        RETURNING *
        `,
        [req.params.empId, parsed.payrollStatus],
      )
      await writeAuditLog(
        req.authUser,
        'UPDATE_PAYROLL_STATUS',
        'employees',
        String(req.params.empId),
        { from: prevStatus, to: parsed.payrollStatus },
      )
      res.json(mapEmployee(result.rows[0]))
    } catch (err) {
      handleError(res, err)
    }
  },
)

app.put(
  '/api/payroll/:empId/compensation',
  requireAuth,
  requirePermission('payroll:update_comp'),
  async (req, res) => {
    try {
      const parsed = compensationUpdateSchema.parse(req.body)
      const prevRes = await pool.query(
        'SELECT base_salary, fixed_allowance, daily_meal_transport, payroll_status FROM employees WHERE id = $1',
        [req.params.empId],
      )
      if (prevRes.rowCount === 0) {
        res.status(404).json({ error: 'Karyawan tidak ditemukan.' })
        return
      }
      const before = prevRes.rows[0]

      const result = await pool.query(
        `
        UPDATE employees SET
          base_salary = $2,
          fixed_allowance = $3,
          daily_meal_transport = $4,
          payroll_status = $5,
          updated_at = NOW()
        WHERE id = $1
        RETURNING *
        `,
        [
          req.params.empId,
          parsed.baseSalary,
          parsed.fixedAllowance,
          parsed.dailyMealTransport,
          parsed.payrollStatus,
        ],
      )
      await writeAuditLog(
        req.authUser,
        'UPDATE_COMPENSATION',
        'employees',
        String(req.params.empId),
        {
          before: {
            baseSalary: Number(before.base_salary),
            fixedAllowance: Number(before.fixed_allowance),
            dailyMealTransport: Number(before.daily_meal_transport),
            payrollStatus: String(before.payroll_status),
          },
          after: parsed,
        },
      )
      res.json(mapEmployee(result.rows[0]))
    } catch (err) {
      handleError(res, err)
    }
  },
)

app.post(
  '/api/payroll/process-all',
  requireAuth,
  requirePermission('payroll:process_all'),
  async (req, res) => {
    try {
      const parsed = processAllPayrollSchema.parse(req.body ?? {})
      const result =
        parsed.department === 'ALL'
          ? await pool.query(
              `UPDATE employees SET payroll_status = 'Dibayarkan', updated_at = NOW() RETURNING id`,
            )
          : await pool.query(
              `UPDATE employees SET payroll_status = 'Dibayarkan', updated_at = NOW() WHERE department = $1 RETURNING id`,
              [parsed.department],
            )
      const updatedCount = result.rowCount ?? 0
      await writeAuditLog(req.authUser, 'PROCESS_ALL_PAYROLL', 'payroll', parsed.department, {
        updatedCount,
      })
      res.json({ updatedCount })
    } catch (err) {
      handleError(res, err)
    }
  },
)

/* ==================== USER MANAGEMENT & AUDIT LOGS (HR_ADMIN) ==================== */

app.get(
  '/api/users',
  requireAuth,
  requirePermission('users:manage'),
  async (_req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          u.id, u.email, u.full_name, u.role_code, u.emp_id, u.is_active, u.created_at,
          r.label AS role_label, r.data_scope,
          e.name AS employee_name
        FROM users u
        JOIN roles r ON r.code = u.role_code
        LEFT JOIN employees e ON e.id = u.emp_id
        ORDER BY u.created_at ASC, u.id ASC
      `)
      res.json(result.rows.map(mapManagedUser))
    } catch (err) {
      handleError(res, err)
    }
  },
)

app.post(
  '/api/users',
  requireAuth,
  requirePermission('users:manage'),
  async (req, res) => {
    const client = await pool.connect()
    try {
      const parsed = userCreateSchema.parse(req.body)
      await client.query('BEGIN')
      const id = await generateNextId(client, 'users', 'USR-')
      const passwordHash = hashPassword(parsed.password)
      const empId = parsed.empId || null

      const ins = await client.query(
        `
        INSERT INTO users (id, email, password_hash, full_name, role_code, emp_id, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id
        `,
        [
          id,
          parsed.email.toLowerCase(),
          passwordHash,
          parsed.fullName,
          parsed.roleCode,
          empId,
          parsed.isActive,
        ],
      )

      const fetched = await client.query(
        `
        SELECT
          u.id, u.email, u.full_name, u.role_code, u.emp_id, u.is_active, u.created_at,
          r.label AS role_label, r.data_scope,
          e.name AS employee_name
        FROM users u
        JOIN roles r ON r.code = u.role_code
        LEFT JOIN employees e ON e.id = u.emp_id
        WHERE u.id = $1
        `,
        [ins.rows[0].id],
      )
      await client.query('COMMIT')
      await writeAuditLog(req.authUser, 'CREATE', 'users', id, {
        email: parsed.email.toLowerCase(),
        roleCode: parsed.roleCode,
        empId,
      })
      res.status(201).json(mapManagedUser(fetched.rows[0]))
    } catch (err) {
      await client.query('ROLLBACK')
      handleError(res, err)
    } finally {
      client.release()
    }
  },
)

app.put(
  '/api/users/:id',
  requireAuth,
  requirePermission('users:manage'),
  async (req, res) => {
    try {
      const parsed = userUpdateSchema.parse(req.body)
      const actor = req.authUser!

      if (
        req.params.id === actor.id &&
        (!parsed.isActive || parsed.roleCode !== 'HR_ADMIN')
      ) {
        res.status(400).json({
          error: 'Anda tidak dapat menonaktifkan atau menurunkan role akun HR Admin Anda sendiri.',
        })
        return
      }

      const empId = parsed.empId || null
      if (parsed.password) {
        const passwordHash = hashPassword(parsed.password)
        const upd = await pool.query(
          `
          UPDATE users SET
            email = $2,
            full_name = $3,
            password_hash = $4,
            role_code = $5,
            emp_id = $6,
            is_active = $7,
            updated_at = NOW()
          WHERE id = $1
          RETURNING id
          `,
          [
            req.params.id,
            parsed.email.toLowerCase(),
            parsed.fullName,
            passwordHash,
            parsed.roleCode,
            empId,
            parsed.isActive,
          ],
        )
        if (upd.rowCount === 0) {
          res.status(404).json({ error: 'Akun user tidak ditemukan.' })
          return
        }
      } else {
        const upd = await pool.query(
          `
          UPDATE users SET
            email = $2,
            full_name = $3,
            role_code = $4,
            emp_id = $5,
            is_active = $6,
            updated_at = NOW()
          WHERE id = $1
          RETURNING id
          `,
          [
            req.params.id,
            parsed.email.toLowerCase(),
            parsed.fullName,
            parsed.roleCode,
            empId,
            parsed.isActive,
          ],
        )
        if (upd.rowCount === 0) {
          res.status(404).json({ error: 'Akun user tidak ditemukan.' })
          return
        }
      }

      // Revoke sesi lama bila user dinonaktifkan
      if (!parsed.isActive) {
        await pool.query('DELETE FROM sessions WHERE user_id = $1', [req.params.id])
      }

      const fetched = await pool.query(
        `
        SELECT
          u.id, u.email, u.full_name, u.role_code, u.emp_id, u.is_active, u.created_at,
          r.label AS role_label, r.data_scope,
          e.name AS employee_name
        FROM users u
        JOIN roles r ON r.code = u.role_code
        LEFT JOIN employees e ON e.id = u.emp_id
        WHERE u.id = $1
        `,
        [req.params.id],
      )
      await writeAuditLog(actor, 'UPDATE', 'users', String(req.params.id), {
        email: parsed.email.toLowerCase(),
        roleCode: parsed.roleCode,
        empId,
        isActive: parsed.isActive,
        passwordReset: Boolean(parsed.password),
      })
      res.json(mapManagedUser(fetched.rows[0]))
    } catch (err) {
      handleError(res, err)
    }
  },
)

app.delete(
  '/api/users/:id',
  requireAuth,
  requirePermission('users:manage'),
  async (req, res) => {
    if (req.params.id === req.authUser!.id) {
      res.status(400).json({ error: 'Anda tidak dapat menghapus akun login sendiri.' })
      return
    }
    try {
      const del = await pool.query(
        'DELETE FROM users WHERE id = $1 RETURNING id, email',
        [req.params.id],
      )
      if (del.rowCount === 0) {
        res.status(404).json({ error: 'Akun user tidak ditemukan.' })
        return
      }
      await writeAuditLog(req.authUser, 'DELETE', 'users', String(del.rows[0].id), {
        email: String(del.rows[0].email),
      })
      res.json({ deleted: true, id: String(del.rows[0].id) })
    } catch (err) {
      handleError(res, err)
    }
  },
)

app.get(
  '/api/audit-logs',
  requireAuth,
  requirePermission('audit:read'),
  async (_req, res) => {
    try {
      const result = await pool.query(`
        SELECT * FROM audit_logs
        ORDER BY created_at DESC, id DESC
        LIMIT 150
      `)
      res.json(result.rows.map(mapAuditLog))
    } catch (err) {
      handleError(res, err)
    }
  },
)

export { app }
export default app

if (process.env.VERCEL !== '1') {
  app.listen(API_PORT, '127.0.0.1', () => {
    console.log(
      `NusaHRIS API server running at http://127.0.0.1:${API_PORT} (PostgreSQL db: "${DB_NAME}", RBAC 3 Role aktif)`,
    )
  })
}
