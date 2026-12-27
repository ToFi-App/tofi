import 'dotenv/config'
import { defineConfig } from 'drizzle-kit'

// The hosted database is production. Its migrations run in GitHub Actions
// (.github/workflows/database-migrations.yml), so from anywhere else every drizzle-kit command that
// connects refuses it. `generate` only reads files.
const connects = !process.argv.includes('generate')
const host = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL).hostname : null
const isLocal = host === '127.0.0.1' || host === 'localhost'
if (connects && host && !isLocal && process.env.GITHUB_ACTIONS !== 'true') {
  throw new Error(
    'DATABASE_URL is the hosted (production) database, which only the "Database migrations" GitHub workflow changes. Use `npm run db:migrate` for local dev.',
  )
}

export default defineConfig({
  schema: './src/lib/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  // auth.users is Supabase-managed — schema.ts only references it for FK typing,
  // it must never be created/altered/dropped by our own migrations.
  schemaFilter: ['public'],
})
