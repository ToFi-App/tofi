/**
 * The local dev database: a light Supabase in Docker, separate from the hosted project.
 *
 *   npm run db:start   start it, point the local backend and app at it, apply new migrations
 *   npm run db:stop    stop it; the data stays
 *
 * Writes backend/.env.dev and frontend/.env.development.local, both gitignored. The hosted
 * project's settings in backend/.env and frontend/.env are read for the few values that aren't
 * about the database, and never changed.
 */
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const backend = fileURLToPath(new URL('..', import.meta.url))
const root = fileURLToPath(new URL('../..', import.meta.url))
const BACKEND_ENV = `${backend}.env.dev`
const APP_ENV = `${root}frontend/.env.development.local`

const STACK_NAME = 'tofi-dev'

const readEnv = (path) => (existsSync(path) ? dotenv.parse(readFileSync(path)) : {})

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], ...options })
  if (result.error?.code === 'ENOENT') fail(`${command} isn't installed. Run: brew install supabase`)
  if (result.status !== 0) fail(`"${command} ${args.join(' ')}" failed.`)
  return result.stdout
}

/**
 * The CLI looks a name up within the current git branch, so by name every branch would get its own
 * empty database. An id works from any branch, which keeps one database for this checkout.
 */
function existingStackId() {
  const { stacks } = JSON.parse(run('supabase', ['stack', 'list', '--output-format', 'json']))
  return stacks.find((stack) => stack.name === STACK_NAME && `${stack.project_root}/` === root)?.id
}

function fail(message) {
  console.error(message)
  process.exit(1)
}

function writeEnv(path, values) {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value ?? ''}`)
  writeFileSync(path, `# Written by backend/scripts/dev-db.mjs (npm run db:start). Local dev only.\n${lines.join('\n')}\n`)
}

function start() {
  if (spawnSync('docker', ['info'], { stdio: 'ignore' }).status !== 0) fail('Docker is not running. Open OrbStack, then try again.')

  const hosted = readEnv(`${backend}.env`)
  const app = readEnv(`${root}frontend/.env`)
  const googleIds = [app.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, app.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID].filter(Boolean).join(',')

  const { env: local } = JSON.parse(
    run('supabase', ['start', '--stack', existingStackId() ?? STACK_NAME, '--runtime', 'docker', '--output-format', 'json'], {
      env: { ...process.env, TOFI_GOOGLE_CLIENT_IDS: googleIds },
    }),
  )

  const port = hosted.PORT || '3000'
  const previous = readEnv(BACKEND_ENV)
  writeEnv(BACKEND_ENV, {
    DATABASE_URL: local.DB_URL,
    SUPABASE_URL: local.API_URL,
    SUPABASE_ANON_KEY: local.PUBLISHABLE_KEY,
    SUPABASE_SERVICE_ROLE_KEY: local.SECRET_KEY,
    // Kept across runs: Plaid tokens already saved locally can only be read with the same key.
    ACCESS_TOKEN_ENCRYPTION_KEY: previous.ACCESS_TOKEN_ENCRYPTION_KEY || randomBytes(32).toString('hex'),
    PORT: port,
    PLAID_REDIRECT_URI: hosted.PLAID_REDIRECT_URI,
    ALPACA_KEY_ID: hosted.ALPACA_KEY_ID,
    ALPACA_SECRET_KEY: hosted.ALPACA_SECRET_KEY,
    // Filled in by hand here, with the sandbox secret, to try a trial or paid account.
    TOFI_PLAID_CLIENT_ID: previous.TOFI_PLAID_CLIENT_ID,
    TOFI_PLAID_SECRET: previous.TOFI_PLAID_SECRET,
    REVENUECAT_SECRET_KEY: previous.REVENUECAT_SECRET_KEY,
    REVENUECAT_PROJECT_ID: previous.REVENUECAT_PROJECT_ID,
    REVENUECAT_WEBHOOK_SECRET: previous.REVENUECAT_WEBHOOK_SECRET,
    CRON_SECRET: previous.CRON_SECRET,
    REMOVE_ENDED_CONNECTIONS: previous.REMOVE_ENDED_CONNECTIONS,
    // The app's own project, so a flag turned on for you is on in both.
    POSTHOG_KEY: app.EXPO_PUBLIC_POSTHOG_KEY,
    POSTHOG_HOST: app.EXPO_PUBLIC_POSTHOG_HOST,
  })
  // Expo reads this over frontend/.env in development only, so release builds are unaffected.
  writeEnv(APP_ENV, {
    EXPO_PUBLIC_SUPABASE_URL: local.API_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: local.PUBLISHABLE_KEY,
    EXPO_PUBLIC_API_URL: `http://localhost:${port}`,
  })

  run('npm', ['run', '--silent', 'db:migrate'], { cwd: backend, stdio: 'inherit' })

  console.log(`\nLocal database ready. Browse it at ${local.STUDIO_URL}`)
  console.log('Next: npm run dev here, and restart Expo so it picks up the local settings.')
}

const command = process.argv[2]
if (command === 'start') start()
else if (command === 'stop') {
  const id = existingStackId()
  if (id) run('supabase', ['stop', '--stack', id], { stdio: 'inherit' })
  else console.log('The local database has not been created yet.')
}
else fail('Usage: node scripts/dev-db.mjs start | stop')
