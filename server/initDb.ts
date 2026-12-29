import fs from 'node:fs/promises'
import path from 'node:path'
import dotenv from 'dotenv'
import pg from 'pg'
import { DB_NAME, getPgConfig } from './db.ts'

dotenv.config()

const { Client } = pg

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`
}

async function initDatabase() {
  const safeDbName = DB_NAME.trim()
  if (!safeDbName) {
    throw new Error('Nama database PGDATABASE tidak boleh kosong.')
  }

  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim())

  // 1. Untuk PostgreSQL lokal (tanpa DATABASE_URL), buat database jika belum ada.
  //    Untuk managed DB seperti Supabase/Neon (memakai DATABASE_URL), database sudah tersedia.
  if (!hasDatabaseUrl) {
    const adminClient = new Client(getPgConfig('postgres'))
    try {
      await adminClient.connect()
      const check = await adminClient.query(
        'SELECT 1 FROM pg_database WHERE datname = $1',
        [safeDbName],
      )
      if (check.rowCount === 0) {
        await adminClient.query(`CREATE DATABASE ${quoteIdent(safeDbName)}`)
        console.log(`Database "${safeDbName}" berhasil dibuat.`)
      } else {
        console.log(`Database "${safeDbName}" sudah ada.`)
      }
    } finally {
      await adminClient.end()
    }
  } else {
    console.log(`Memakai DATABASE_URL cloud — melewati CREATE DATABASE, menerapkan skema ke "${safeDbName}"...`)
  }

  // 2. Jalankan schema.sql pada database target
  const schemaPath = path.resolve(import.meta.dirname, '..', 'db', 'schema.sql')
  const schemaSql = await fs.readFile(schemaPath, 'utf-8')

  const dbClient = new Client(hasDatabaseUrl ? getPgConfig() : getPgConfig(safeDbName))
  try {
    await dbClient.connect()
    await dbClient.query(schemaSql)
    console.log(`Skema tabel pada database "${safeDbName}" berhasil diterapkan (0 data dummy).`)
  } finally {
    await dbClient.end()
  }
}

initDatabase().catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err)
  console.error('Gagal menginisialisasi database PostgreSQL:', msg)
  process.exit(1)
})
