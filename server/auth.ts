import crypto from 'node:crypto'
import type express from 'express'
import { pool } from './db.ts'

export type RoleCode = 'HR_ADMIN' | 'FINANCE' | 'EMPLOYEE'
export type DataScope = 'ALL' | 'SELF'

export interface AuthenticatedUser {
  id: string
  email: string
  fullName: string
  roleCode: RoleCode
  roleLabel: string
  dataScope: DataScope
  empId: string | null
  isActive: boolean
  permissions: string[]
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser
      sessionToken?: string
    }
  }
}

export const SESSION_COOKIE_NAME = 'nusahris_session'
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7 // 7 hari

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':')
  if (parts.length !== 2) return false
  const [salt, keyHex] = parts
  if (!salt || !keyHex) return false
  const keyBuf = Buffer.from(keyHex, 'hex')
  const derivedBuf = crypto.scryptSync(password, salt, 64)
  if (keyBuf.length !== derivedBuf.length) return false
  return crypto.timingSafeEqual(keyBuf, derivedBuf)
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {}
  if (!cookieHeader) return result
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const key = part.slice(0, idx).trim()
    const val = part.slice(idx + 1).trim()
    if (key) {
      try {
        result[key] = decodeURIComponent(val)
      } catch {
        result[key] = val
      }
    }
  }
  return result
}

export function setSessionCookie(res: express.Response, token: string): void {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000)
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ]
  if (isProd) parts.push('Secure')
  res.setHeader('Set-Cookie', parts.join('; '))
}

export function clearSessionCookie(res: express.Response): void {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ]
  if (isProd) parts.push('Secure')
  res.setHeader('Set-Cookie', parts.join('; '))
}

export async function createSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url')
  const tokenHash = hashToken(token)
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)

  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)`,
    [tokenHash, userId, expiresAt.toISOString()],
  )
  return token
}

export async function deleteSession(token: string | undefined): Promise<void> {
  if (!token) return
  await pool.query(`DELETE FROM sessions WHERE token_hash = $1`, [hashToken(token)])
}

export async function getUserPermissions(roleCode: RoleCode): Promise<string[]> {
  const res = await pool.query(
    `SELECT permission_code FROM role_permissions WHERE role_code = $1 ORDER BY permission_code ASC`,
    [roleCode],
  )
  return res.rows.map((r) => String(r.permission_code))
}

export async function findAuthenticatedUserByToken(
  token: string,
): Promise<AuthenticatedUser | null> {
  const tokenHash = hashToken(token)
  const res = await pool.query(
    `
    SELECT
      u.id, u.email, u.full_name, u.role_code, u.emp_id, u.is_active,
      r.label AS role_label, r.data_scope
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    JOIN roles r ON r.code = u.role_code
    WHERE s.token_hash = $1
      AND s.expires_at > NOW()
      AND u.is_active = TRUE
    `,
    [tokenHash],
  )
  if (res.rowCount === 0) return null
  const row = res.rows[0]
  const roleCode = String(row.role_code) as RoleCode
  const permissions = await getUserPermissions(roleCode)

  return {
    id: String(row.id),
    email: String(row.email),
    fullName: String(row.full_name),
    roleCode,
    roleLabel: String(row.role_label),
    dataScope: String(row.data_scope) as DataScope,
    empId: row.emp_id ? String(row.emp_id) : null,
    isActive: Boolean(row.is_active),
    permissions,
  }
}

export function hasPermission(user: AuthenticatedUser, permission: string): boolean {
  return user.permissions.includes(permission)
}

export const requireAuth: express.RequestHandler = async (req, res, next) => {
  try {
    const cookies = parseCookies(req.headers.cookie)
    const token = cookies[SESSION_COOKIE_NAME]
    if (!token) {
      res.status(401).json({ error: 'Sesi belum aktif. Silakan login terlebih dahulu.' })
      return
    }
    const user = await findAuthenticatedUserByToken(token)
    if (!user) {
      clearSessionCookie(res)
      res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan login ulang.' })
      return
    }
    req.authUser = user
    req.sessionToken = token
    next()
  } catch (err) {
    console.error('[requireAuth error]', err)
    res.status(503).json({ error: 'Gagal memverifikasi sesi di PostgreSQL.' })
  }
}

export function requirePermission(permission: string): express.RequestHandler {
  return (req, res, next) => {
    const user = req.authUser
    if (!user) {
      res.status(401).json({ error: 'Silakan login terlebih dahulu.' })
      return
    }
    if (!hasPermission(user, permission)) {
      res.status(403).json({
        error: `Akses ditolak: role "${user.roleLabel}" tidak memiliki izin "${permission}".`,
      })
      return
    }
    next()
  }
}

export async function writeAuditLog(
  actor: AuthenticatedUser | undefined,
  action: string,
  resource: string,
  targetId: string | null,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  try {
    await pool.query(
      `
      INSERT INTO audit_logs (actor_user_id, actor_email, actor_role, action, resource, target_id, metadata)
      VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
      `,
      [
        actor?.id ?? null,
        actor?.email ?? null,
        actor?.roleCode ?? null,
        action,
        resource,
        targetId,
        JSON.stringify(metadata),
      ],
    )
  } catch (err) {
    console.error('[audit_logs write error]', err)
  }
}
