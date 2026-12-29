import dotenv from 'dotenv'
import { hashPassword, type RoleCode } from './auth.ts'
import { pool } from './db.ts'

dotenv.config()

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'NusaDemo123!'

interface DemoAccountSpec {
  id: string
  email: string
  fullName: string
  roleCode: RoleCode
  linkEmployee: boolean
}

const DEMO_ACCOUNTS: DemoAccountSpec[] = [
  {
    id: 'USR-DEMO-HR',
    email: 'hr.demo@nusahris.local',
    fullName: 'Demo HR Admin',
    roleCode: 'HR_ADMIN',
    linkEmployee: false,
  },
  {
    id: 'USR-DEMO-EMP',
    email: 'employee.demo@nusahris.local',
    fullName: 'Demo Karyawan (ESS)',
    roleCode: 'EMPLOYEE',
    linkEmployee: true,
  },
  {
    id: 'USR-DEMO-FIN',
    email: 'finance.demo@nusahris.local',
    fullName: 'Demo Finance & Payroll',
    roleCode: 'FINANCE',
    linkEmployee: true,
  },
]

async function main() {
  const pwHash = hashPassword(DEMO_PASSWORD)

  for (const acc of DEMO_ACCOUNTS) {
    let empId: string | null = null
    let empName: string | null = null

    if (acc.linkEmployee) {
      // Gunakan tautan eksisting jika masih valid, atau ambil karyawan berikutnya yang belum tertaut
      const curRes = await pool.query(
        `
        SELECT u.emp_id, e.name
        FROM users u
        JOIN employees e ON e.id = u.emp_id
        WHERE u.id = $1
        `,
        [acc.id],
      )
      if (curRes.rows[0]?.emp_id) {
        empId = String(curRes.rows[0].emp_id)
        empName = String(curRes.rows[0].name)
      } else {
        const availRes = await pool.query(
          `
          SELECT e.id, e.name
          FROM employees e
          LEFT JOIN users u ON u.emp_id = e.id AND u.id <> $1
          WHERE u.id IS NULL
          ORDER BY e.id ASC
          LIMIT 1
          `,
          [acc.id],
        )
        if (availRes.rows[0]?.id) {
          empId = String(availRes.rows[0].id)
          empName = String(availRes.rows[0].name)
        }
      }
    }

    const fullName =
      acc.roleCode === 'EMPLOYEE' && empName
        ? `${empName} (Demo ESS)`
        : acc.roleCode === 'FINANCE' && empName
          ? `${empName} (Demo Finance)`
          : acc.fullName

    await pool.query(
      `
      INSERT INTO users (id, email, password_hash, full_name, role_code, emp_id, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, TRUE)
      ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        password_hash = EXCLUDED.password_hash,
        full_name = EXCLUDED.full_name,
        role_code = EXCLUDED.role_code,
        emp_id = COALESCE(EXCLUDED.emp_id, users.emp_id),
        is_active = TRUE,
        updated_at = NOW()
      `,
      [acc.id, acc.email, pwHash, fullName, acc.roleCode, empId],
    )

    console.log(
      `[${acc.roleCode}] ${acc.email} (id: ${acc.id}${empId ? `, linked: ${empId} - ${empName}` : ', unlinked'}) siap digunakan.`,
    )
  }

  console.log(`\nPassword untuk semua akun demo lokal: ${DEMO_PASSWORD}`)
  await pool.end()
}

main().catch((err: unknown) => {
  console.error('Gagal membuat akun demo:', err)
  process.exit(1)
})
