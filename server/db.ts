import dotenv from 'dotenv'
import pg from 'pg'

dotenv.config()

const { Pool } = pg

export function getPgConfig(databaseOverride?: string): pg.PoolConfig {
  const databaseUrl = process.env.DATABASE_URL?.trim()
  if (databaseUrl && !databaseOverride) {
    return { connectionString: databaseUrl }
  }
  if (databaseUrl && databaseOverride) {
    const parsed = new URL(databaseUrl)
    parsed.pathname = `/${encodeURIComponent(databaseOverride)}`
    return { connectionString: parsed.toString() }
  }

  return {
    host: process.env.PGHOST || '127.0.0.1',
    port: Number(process.env.PGPORT) || 5432,
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD ?? '',
    database: databaseOverride || process.env.PGDATABASE || 'nusahris',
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
