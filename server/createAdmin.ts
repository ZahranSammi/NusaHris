import readline from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'
import dotenv from 'dotenv'
import { hashPassword, type RoleCode } from './auth.ts'
import { pool } from './db.ts'

dotenv.config()

const VALID_ROLES: readonly RoleCode[] = ['HR_ADMIN', 'FINANCE', 'EMPLOYEE']

async function main() {
  const rl = readline.createInterface({ input, output })
  try {
    const emailInput =
      process.env.ADMIN_EMAIL?.trim() ||
      (await rl.question('Email akun HR Admin (contoh: admin@perusahaan.co.id): ')).trim()

    if (!emailInput || !emailInput.includes('@')) {
      throw new Error('Email tidak valid.')
    }

    const nameInput =
      process.env.ADMIN_NAME?.trim() ||
      (await rl.question('Nama lengkap (default: HR Admin): ')).trim() ||
      'HR Admin'

    const roleRaw = (
      process.env.ADMIN_ROLE?.trim() || 'HR_ADMIN'
    ).toUpperCase() as RoleCode
    if (!VALID_ROLES.includes(roleRaw)) {
      throw new Error(`Role tidak valid. Pilih salah satu: ${VALID_ROLES.join(', ')}`)
    }

    const passwordInput =
      process.env.ADMIN_PASSWORD ||
      (await rl.question('Password (minimal 8 karakter): '))

    if (!passwordInput || passwordInput.length < 8) {
      throw new Error('Password minimal 8 karakter.')
    }

    const passwordHash = hashPassword(passwordInput)
    const email = emailInput.toLowerCase()

    const countRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM users')
    const id = `USR-${String(Number(countRes.rows[0]?.cnt ?? 0) + 1).padStart(3, '0')}`

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email])
    if (existing.rowCount && existing.rowCount > 0) {
      await pool.query(
        `
        UPDATE users
        SET full_name = $2, password_hash = $3, role_code = $4, is_active = TRUE, updated_at = NOW()
        WHERE email = $1
        `,
        [email, nameInput, passwordHash, roleRaw],
      )
      console.log(`Akun "${email}" (${roleRaw}) berhasil diperbarui.`)
    } else {
      await pool.query(
        `
        INSERT INTO users (id, email, password_hash, full_name, role_code, is_active)
        VALUES ($1, $2, $3, $4, $5, TRUE)
        `,
        [id, email, passwordHash, nameInput, roleRaw],
      )
      console.log(`Akun "${email}" (${roleRaw}, id: ${id}) berhasil dibuat!`)
    }
  } finally {
    rl.close()
    await pool.end()
  }
}

main().catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err)
  console.error('Gagal membuat akun admin:', msg)
  process.exit(1)
})
