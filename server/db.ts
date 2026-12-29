import dotenv from 'dotenv'
import pg from 'pg'

dotenv.config()

const { Pool } = pg

function isLocalHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase()
  return h === 'localhost' || h === '127.0.0.1' || h === '::1'
}

export function getPgConfig(databaseOverride?: string): pg.PoolConfig {
  const databaseUrl = process.env.DATABASE_URL?.trim()
  const maxConnections = process.env.VERCEL === '1' ? 3 : 10
  const explicitSsl = process.env.PGSSL?.trim().toLowerCase()

  if (databaseUrl) {
    const parsed = new URL(databaseUrl)
    if (databaseOverride) {
      parsed.pathname = `/${encodeURIComponent(databaseOverride)}`
    }

    const useSsl =
      explicitSsl === 'true'
        ? true
        : explicitSsl === 'false'
          ? false
          : !isLocalHost(parsed.hostname)

    // Strip sslmode so explicit ssl option controls verification cleanly
    if (useSsl && explicitSsl !== 'strict') {
      parsed.searchParams.delete('sslmode')
    }

    return {
      connectionString: parsed.toString(),
      max: maxConnections,
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 10_000,
      ...(useSsl
        ? { ssl: explicitSsl === 'strict' ? true : { rejectUnauthorized: false } }
        : {}),
    }
  }

  const host = process.env.PGHOST || '127.0.0.1'
  const useSsl =
    explicitSsl === 'true'
      ? true
      : explicitSsl === 'false'
        ? false
        : !isLocalHost(host)

  return {
    host,
    port: Number(process.env.PGPORT) || 5432,
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD ?? '',
    database: databaseOverride || process.env.PGDATABASE || 'nusahris',
    max: maxConnections,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 10_000,
    ...(useSsl
      ? { ssl: explicitSsl === 'strict' ? true : { rejectUnauthorized: false } }
      : {}),
  }
}

export const DB_NAME =
  process.env.PGDATABASE ||
  (() => {
    const url = process.env.DATABASE_URL?.trim()
    if (!url) return 'nusahris'
    try {
      const name = new URL(url).pathname.replace(/^\/+/, '')
      return name || 'nusahris'
    } catch {
      return 'nusahris'
    }
  })()

export const pool = new Pool(getPgConfig())

pool.on('error', (err) => {
  console.error('[PostgreSQL pool error]', err.message)
})
