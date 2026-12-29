import dotenv from 'dotenv'
import { pool } from './db.ts'

dotenv.config()

const TARGET_TOTAL = Math.max(1, Number(process.env.SEED_TOTAL_EMPLOYEES) || 1000)

const DEPARTMENTS = [
  'Warehouse & Logistics',
  'Teknologi Informasi',
  'Human Resources & GA',
  'Finance & Accounting',
  'Sales & Operations',
] as const

type Dept = (typeof DEPARTMENTS)[number]

const DEPT_WEIGHTS: Record<Dept, number> = {
  'Warehouse & Logistics': 0.36,
  'Sales & Operations': 0.24,
  'Teknologi Informasi': 0.16,
  'Finance & Accounting': 0.13,
  'Human Resources & GA': 0.11,
}

const ROLES_BY_DEPT: Record<Dept, { role: string; minBase: number; maxBase: number; allow: number; meal: number }[]> = {
  'Warehouse & Logistics': [
    { role: 'Warehouse Operations Supervisor', minBase: 8500000, maxBase: 11500000, allow: 1600000, meal: 65000 },
    { role: 'Inbound & Inventory Officer', minBase: 5500000, maxBase: 7200000, allow: 900000, meal: 55000 },
    { role: 'Outbound Fulfillment Specialist', minBase: 5400000, maxBase: 6900000, allow: 850000, meal: 55000 },
    { role: 'Forklift Operator (K3)', minBase: 5200000, maxBase: 6400000, allow: 750000, meal: 55000 },
    { role: 'Fleet & Delivery Coordinator', minBase: 6200000, maxBase: 8200000, allow: 1100000, meal: 60000 },
    { role: 'Quality Control Inspector', minBase: 5600000, maxBase: 7100000, allow: 850000, meal: 55000 },
  ],
  'Teknologi Informasi': [
    { role: 'ERP & WMS System Engineer', minBase: 11000000, maxBase: 15500000, allow: 2200000, meal: 70000 },
    { role: 'Fullstack Developer', minBase: 9500000, maxBase: 14000000, allow: 1850000, meal: 70000 },
    { role: 'IT Support & Helpdesk Specialist', minBase: 6000000, maxBase: 8200000, allow: 1000000, meal: 60000 },
    { role: 'Data & BI Analyst', minBase: 8500000, maxBase: 12000000, allow: 1500000, meal: 65000 },
    { role: 'QA Automation Engineer', minBase: 8000000, maxBase: 11000000, allow: 1400000, meal: 65000 },
  ],
  'Human Resources & GA': [
    { role: 'HR Operations Specialist', minBase: 6800000, maxBase: 9200000, allow: 1200000, meal: 60000 },
    { role: 'People & Attendance Admin', minBase: 5800000, maxBase: 7400000, allow: 950000, meal: 60000 },
    { role: 'General Affairs Coordinator', minBase: 6000000, maxBase: 8000000, allow: 1050000, meal: 60000 },
    { role: 'Industrial Relations Officer', minBase: 7500000, maxBase: 10200000, allow: 1350000, meal: 65000 },
  ],
  'Finance & Accounting': [
    { role: 'Payroll & Compensation Officer', minBase: 7500000, maxBase: 10500000, allow: 1450000, meal: 65000 },
    { role: 'Accounting & Tax Staff', minBase: 6400000, maxBase: 8800000, allow: 1150000, meal: 60000 },
    { role: 'Account Receivable Specialist', minBase: 6000000, maxBase: 7900000, allow: 1000000, meal: 60000 },
    { role: 'Finance Analyst', minBase: 8200000, maxBase: 11800000, allow: 1550000, meal: 65000 },
  ],
  'Sales & Operations': [
    { role: 'Key Account Executive', minBase: 7800000, maxBase: 11500000, allow: 1600000, meal: 65000 },
    { role: 'B2B Marketplace Operations Staff', minBase: 5800000, maxBase: 7500000, allow: 950000, meal: 60000 },
    { role: 'Sales Operations Coordinator', minBase: 6500000, maxBase: 8800000, allow: 1150000, meal: 60000 },
    { role: 'Customer Fulfillment Officer', minBase: 5500000, maxBase: 7000000, allow: 850000, meal: 55000 },
  ],
}

const FIRST_NAMES = [
  'Aditya', 'Agung', 'Ahmad', 'Alya', 'Andi', 'Angga', 'Anisa', 'Arif', 'Aulia', 'Bagas',
  'Bayu', 'Budi', 'Cahyo', 'Citra', 'Daffa', 'Dina', 'Dinda', 'Dwi', 'Eka', 'Eko',
  'Fajar', 'Farhan', 'Fikri', 'Fitri', 'Galih', 'Gilang', 'Gita', 'Hafiz', 'Hendra', 'Ilham',
  'Indah', 'Iqbal', 'Irfan', 'Joko', 'Kartika', 'Kevin', 'Laras', 'Lutfi', 'Maya', 'Melati',
  'Miftah', 'Muhammad', 'Nabila', 'Nadia', 'Naufal', 'Nisa', 'Novia', 'Nurul', 'Putra', 'Putri',
  'Rafly', 'Rahma', 'Raka', 'Rama', 'Rani', 'Ratna', 'Reza', 'Rian', 'Rika', 'Rina',
  'Rizky', 'Salsa', 'Sari', 'Satria', 'Siti', 'Sri', 'Taufik', 'Tiara', 'Vina', 'Wahyu',
  'Wulan', 'Yogi', 'Yoga', 'Yuni', 'Zahra', 'Zaki',
]

const LAST_NAMES = [
  'Pratama', 'Saputra', 'Wijaya', 'Kusuma', 'Santoso', 'Hidayat', 'Nugroho', 'Ramadhan',
  'Setiawan', 'Purnama', 'Lestari', 'Rahmawati', 'Handayani', 'Permata', 'Wahyudi',
  'Gunawan', 'Mahendra', 'Kurniawan', 'Utami', 'Fauzi', 'Puspita', 'Susanto', 'Hakim',
  'Firmansyah', 'Anggraini', 'Mulyani', 'Maulana', 'Budiman', 'Wibowo', 'Siregar',
  'Nasution', 'Lubis', 'Harahap', 'Simanjuntak', 'Syahputra', 'Prabowo', 'Yulianto',
  'Irawan', 'Sulistio', 'Hermawan', 'Saputri', 'Maharani', 'Cahyadi', 'Sudirman',
]

const AVATAR_TINTS = [
  { bg: '#EFEFFD', text: '#5B4CE6' },
  { bg: '#E7F8F2', text: '#0F766E' },
  { bg: '#E8F4FD', text: '#0369A1' },
  { bg: '#FEF4E4', text: '#B45309' },
  { bg: '#FDECEF', text: '#BE123C' },
]

const METHODS_BY_DEPT: Record<Dept, string> = {
  'Warehouse & Logistics': 'Biometrik Gudang',
  'Teknologi Informasi': 'Web Geo-Tagging',
  'Human Resources & GA': 'Web Geo-Tagging',
  'Finance & Accounting': 'Web Geo-Tagging',
  'Sales & Operations': 'Mobile GPS Sales',
}

const LEAVE_REASONS_OVERTIME = [
  'Stock opname akhir bulan & bongkar muat supplier',
  'Penanganan lonjakan order e-commerce akhir tahun',
  'Rekonsiliasi data payroll & laporan pajak bulanan',
  'Maintenance server ERP/WMS dan backup database',
  'Pengiriman prioritas mitra distributor B2B',
]

const LEAVE_REASONS_CUTI = [
  'Keperluan keluarga di luar kota',
  'Acara pernikahan kerabat dekat',
  'Urusan administrasi keluarga',
  'Istirahat tahunan terencana',
  'Kontrol kesehatan rutin',
]

// Deterministic pseudo-random generator (mulberry32) so output is reproducible & balanced
function createRng(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pickWeightedDept(r: () => number): Dept {
  const v = r()
  let acc = 0
  for (const d of DEPARTMENTS) {
    acc += DEPT_WEIGHTS[d]
    if (v <= acc) return d
  }
  return 'Warehouse & Logistics'
}

function roundTo100k(val: number): number {
  return Math.round(val / 100000) * 100000
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

async function main() {
  const client = await pool.connect()
  try {
    const existingRes = await client.query('SELECT id FROM employees')
    const existingIds = new Set(existingRes.rows.map((row) => String(row.id)))
    let maxSeq = 0
    for (const id of existingIds) {
      const m = id.match(/(\d+)$/)
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]))
    }

    const toInsert = Math.max(0, TARGET_TOTAL - existingIds.size)
    if (toInsert === 0) {
      console.log(`Database sudah memiliki ${existingIds.size} karyawan (>= target ${TARGET_TOTAL}). Tidak ada data baru ditambahkan.`)
      return
    }

    console.log(`Memiliki ${existingIds.size} karyawan. Menambahkan ${toInsert} karyawan agar total menjadi ${TARGET_TOTAL}...`)

    const rng = createRng(20261229)
    const year = 2026
    const newEmpIds: { id: string; dept: Dept }[] = []

    const empRows: unknown[][] = []
    const attRows: unknown[][] = []

    for (let i = 0; i < toInsert; i++) {
      const seq = maxSeq + 1 + i
      const id = `EMP-${year}-${String(seq).padStart(4, '0')}`
      const dept = pickWeightedDept(rng)
      const roles = ROLES_BY_DEPT[dept]
      const roleSpec = roles[Math.floor(rng() * roles.length)]
      const first = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)]
      const last = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)]
      const name = `${first} ${last}`
      const email = `${first.toLowerCase()}.${last.toLowerCase()}.${seq}@nusadistribusi.co.id`
      const status = rng() < 0.72 ? 'Tetap (PKWTT)' : 'Kontrak (PKWT)'

      const joinYear = 2021 + Math.floor(rng() * 6)
      const joinMonth = 1 + Math.floor(rng() * 12)
      const joinDay = 1 + Math.floor(rng() * 28)
      const joinDate = `${joinYear}-${pad2(joinMonth)}-${pad2(joinDay)}`

      const baseSalary = roundTo100k(
        roleSpec.minBase + rng() * (roleSpec.maxBase - roleSpec.minBase),
      )
      const fixedAllowance = roleSpec.allow
      const dailyMeal = roleSpec.meal
      const leaveQuota = 6 + Math.floor(rng() * 7) // 6..12

      const payRollRand = rng()
      const payrollStatus =
        payRollRand < 0.45
          ? 'Dibayarkan'
          : payRollRand < 0.78
            ? 'Terverifikasi'
            : 'Draft'

      const tint = AVATAR_TINTS[seq % AVATAR_TINTS.length]

      empRows.push([
        id,
        name,
        roleSpec.role,
        dept,
        status,
        joinDate,
        email,
        baseSalary,
        fixedAllowance,
        dailyMeal,
        leaveQuota,
        payrollStatus,
        tint.bg,
        tint.text,
      ])

      // Attendance record (work_days = 22)
      const alpha = rng() < 0.08 ? 1 + (rng() < 0.25 ? 1 : 0) : 0
      const sick = rng() < 0.14 ? 1 : 0
      const leaveDays = rng() < 0.18 ? 1 + (rng() < 0.2 ? 1 : 0) : 0
      const present = Math.max(15, 22 - alpha - sick - leaveDays)
      const late = rng() < 0.28 ? 1 + Math.floor(rng() * 4) : 0
      const overtimeHours = rng() < 0.75 ? Math.floor(rng() * 18) : 0

      const inMin = 45 + Math.floor(rng() * 35) // 07:45 .. 08:19
      const inHour = inMin >= 60 ? 8 : 7
      const todayIn = rng() < 0.05 ? '-' : `${pad2(inHour)}:${pad2(inMin % 60)}`
      const todayOut =
        todayIn === '-' || rng() < 0.2
          ? '-'
          : `${pad2(17 + Math.floor(rng() * 2))}:${pad2(Math.floor(rng() * 55))}`

      attRows.push([
        id,
        present,
        late,
        leaveDays,
        sick,
        alpha,
        overtimeHours,
        todayIn,
        todayOut,
        METHODS_BY_DEPT[dept],
      ])

      newEmpIds.push({ id, dept })
    }

    await client.query('BEGIN')

    // Bulk insert in chunks of 250 rows with chunk-relative parameter indices ($1..$N)
    const CHUNK = 250
    for (let i = 0; i < empRows.length; i += CHUNK) {
      const eChunk = empRows.slice(i, i + CHUNK)
      const eChunkVals: unknown[] = []
      const eChunkPh = eChunk.map((row) => {
        const start = eChunkVals.length
        eChunkVals.push(...row)
        return `(${row.map((_, idx) => `$${start + idx + 1}`).join(', ')})`
      })
      await client.query(
        `
        INSERT INTO employees (
          id, name, role, department, status, join_date, email,
          base_salary, fixed_allowance, daily_meal_transport, leave_quota,
          payroll_status, avatar_bg, avatar_text
        )
        VALUES ${eChunkPh.join(', ')}
        `,
        eChunkVals,
      )

      const aChunk = attRows.slice(i, i + CHUNK)
      const aChunkVals: unknown[] = []
      const aChunkPh = aChunk.map((row) => {
        const start = aChunkVals.length
        aChunkVals.push(...row)
        return `(${row.map((_, idx) => `$${start + idx + 1}`).join(', ')})`
      })
      await client.query(
        `
        INSERT INTO attendance_records (
          emp_id, present, late, leave_days, sick, alpha, overtime_hours,
          today_in, today_out, method
        )
        VALUES ${aChunkPh.join(', ')}
        `,
        aChunkVals,
      )
    }

    // Add 45 realistic leave/overtime requests spread across the pool
    const reqCountRes = await client.query('SELECT id FROM leave_requests')
    let reqSeq = 0
    for (const r of reqCountRes.rows) {
      const m = String(r.id).match(/(\d+)$/)
      if (m) reqSeq = Math.max(reqSeq, Number(m[1]))
    }

    const reqValues: unknown[] = []
    const reqPlaceholders: string[] = []
    const totalReqToAdd = 45
    for (let i = 0; i < totalReqToAdd; i++) {
      const target = newEmpIds[Math.floor(rng() * newEmpIds.length)]
      const reqId = `REQ-${String(reqSeq + 1 + i).padStart(4, '0')}`
      const isOvertime = rng() < 0.58
      const type = isOvertime ? 'Lembur Operasional' : 'Cuti Tahunan'
      const amount = isOvertime ? 2 + Math.floor(rng() * 5) : 1 + Math.floor(rng() * 3)
      const dayNum = 10 + Math.floor(rng() * 20)
      const dateRange = `${dayNum} Des 2026 (${amount} ${isOvertime ? 'Jam' : 'Hari'})`
      const reason = isOvertime
        ? LEAVE_REASONS_OVERTIME[Math.floor(rng() * LEAVE_REASONS_OVERTIME.length)]
        : LEAVE_REASONS_CUTI[Math.floor(rng() * LEAVE_REASONS_CUTI.length)]
      const statusRoll = rng()
      const status =
        statusRoll < 0.45 ? 'Menunggu' : statusRoll < 0.85 ? 'Disetujui' : 'Ditolak'

      const base = reqValues.length
      reqPlaceholders.push(
        `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7})`,
      )
      reqValues.push(reqId, target.id, type, dateRange, amount, reason, status)
    }

    await client.query(
      `
      INSERT INTO leave_requests (id, emp_id, type, date_range, amount, reason, status)
      VALUES ${reqPlaceholders.join(', ')}
      `,
      reqValues,
    )

    // Seed 6 days of realistic daily_attendance_logs scaled for 1,000 staff
    const dailyOffsets = [
      { offset: 5, load: 74, ot: 1120 },
      { offset: 4, load: 86, ot: 1640 },
      { offset: 3, load: 95, ot: 2180 },
      { offset: 2, load: 79, ot: 1290 },
      { offset: 1, load: 92, ot: 1890 },
      { offset: 0, load: 94, ot: 1750 },
    ]
    for (const d of dailyOffsets) {
      const empCount = Math.round((TARGET_TOTAL * d.load) / 100)
      const totalHours = empCount * 8 + d.ot
      await client.query(
        `
        INSERT INTO daily_attendance_logs (log_date, emp_count, overtime_hours, load_pct, total_hours, updated_at)
        VALUES (CURRENT_DATE - $1::int, $2, $3, $4, $5, NOW())
        ON CONFLICT (log_date) DO UPDATE SET
          emp_count = EXCLUDED.emp_count,
          overtime_hours = EXCLUDED.overtime_hours,
          load_pct = EXCLUDED.load_pct,
          total_hours = EXCLUDED.total_hours,
          updated_at = NOW()
        `,
        [d.offset, empCount, d.ot, d.load, totalHours],
      )
    }

    await client.query('COMMIT')

    const finalEmp = await client.query('SELECT COUNT(*)::int AS cnt FROM employees')
    const byDept = await client.query(
      'SELECT department, COUNT(*)::int AS cnt FROM employees GROUP BY department ORDER BY cnt DESC',
    )
    console.log(`Selesai! Total karyawan sekarang: ${finalEmp.rows[0].cnt}`)
    console.log('Distribusi per departemen:', byDept.rows)
    console.log(`Ditambahkan ${totalReqToAdd} pengajuan cuti/lembur & 6 hari log presensi.`)
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
    await pool.end()
  }
}

main().catch((err) => {
  console.error('Gagal melakukan seeding 1000 karyawan:', err)
  process.exit(1)
})
