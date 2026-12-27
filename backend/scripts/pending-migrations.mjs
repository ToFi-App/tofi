/**
 * Lists the migrations in backend/drizzle that DATABASE_URL hasn't had yet. Only reads.
 * --fail-if-any exits 1 when there are some, to confirm a migrate run finished the job.
 *
 * drizzle-kit applies a migration only when its journal time is later than the newest one already
 * applied, and silently skips any other. Looking each time up catches a skipped one.
 */
import { readFileSync } from 'node:fs'
import postgres from 'postgres'

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set.')
  process.exit(1)
}

const drizzle = new URL('../drizzle/', import.meta.url)
const { entries } = JSON.parse(readFileSync(new URL('meta/_journal.json', drizzle), 'utf8'))

const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false })
const [{ ledger }] = await sql`select to_regclass('drizzle.__drizzle_migrations') as ledger`
const applied = new Set(ledger ? (await sql`select created_at from drizzle.__drizzle_migrations`).map((row) => Number(row.created_at)) : [])
await sql.end()

const pending = entries.filter((entry) => !applied.has(entry.when)).map((entry) => entry.tag)
console.log(pending.length ? `Not applied yet:\n${pending.map((tag) => `  ${tag}`).join('\n')}` : 'Every migration is applied.')
if (pending.length && process.argv.includes('--fail-if-any')) process.exit(1)
