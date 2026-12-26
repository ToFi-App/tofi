/** What `npm run demo` and `npm run screenshots` share: the demo's Metro, and the app on a simulator. */
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const FRONTEND_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BUNDLE_ID = 'com.qihongw08.ledge'
/** Its own port, so the demo runs beside an ordinary `npm start`. */
const METRO_PORT = 8090
const METRO_HOST = `localhost:${METRO_PORT}`

/**
 * EXPO_PUBLIC_DEMO turns demo mode on. The rest replace what's in .env (a value already in the
 * environment wins over the file), so not even a bug in demo mode could reach a real service.
 */
export const DEMO_ENV = {
  EXPO_PUBLIC_DEMO: '1',
  EXPO_PUBLIC_API_URL: 'http://demo.invalid',
  EXPO_PUBLIC_SUPABASE_URL: 'http://demo.invalid',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: 'demo',
  EXPO_PUBLIC_POSTHOG_KEY: '',
  EXPO_PUBLIC_LOGO_DEV_KEY: '',
}

export const log = (message) => process.stdout.write(`\x1b[2m[demo]\x1b[0m ${message}\n`)
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function simctl(...args) {
  return execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
}

/** The value after a flag on the command line: `--device "iPhone 17 Pro"`. */
export function option(name) {
  const at = process.argv.indexOf(`--${name}`)
  return at === -1 ? undefined : process.argv[at + 1]
}

function simulators() {
  return Object.values(JSON.parse(simctl('list', 'devices', 'available', '--json')).devices).flat()
}

/**
 * The simulator named, or the newest Pro Max: its screen is the size App Store Connect asks for.
 * simctl lists runtimes oldest first, so the last match is on the newest iOS.
 */
export function pickSimulator(name = option('device')) {
  const phones = simulators()
  const matches = name
    ? phones.filter((d) => d.name === name || d.udid === name)
    : phones.filter((d) => /^iPhone \d+ Pro Max$/.test(d.name))
  const newest = matches.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).at(-1)
  if (!newest) throw new Error(name ? `No simulator named "${name}".` : 'No iPhone Pro Max simulator. Pick one with --device "<name>".')
  return newest
}

async function isMetroUp() {
  try {
    return (await (await fetch(`http://${METRO_HOST}/status`)).text()).includes('running')
  } catch {
    return false
  }
}

/** Starts the demo's Metro and waits for it, or returns null when one is already up. */
export async function startMetro({ stdio, env = {} }) {
  if (await isMetroUp()) {
    log(`using the demo already running on :${METRO_PORT}`)
    return null
  }
  const metro = spawn('npx', ['expo', 'start', '--port', String(METRO_PORT)], {
    cwd: FRONTEND_DIR,
    stdio,
    env: { ...process.env, ...DEMO_ENV, ...env },
  })
  let exited = false
  metro.on('exit', () => (exited = true))
  while (!(await isMetroUp())) {
    if (exited) throw new Error('Metro stopped before it was ready.')
    await sleep(500)
  }
  return metro
}

/** Boots the simulator and makes sure it has a debug build, the only kind that loads from Metro. */
export function prepareSimulator({ udid, name, state }) {
  if (state !== 'Booted') log(`starting ${name}`)
  simctl('bootstatus', udid, '-b')
  spawnSync('open', ['-a', 'Simulator', '--args', '-CurrentDeviceUDID', udid])
  if (!process.argv.includes('--build')) {
    // The newest build anywhere, not just any build here: one from before a native module was added
    // crashes on launch. Installing over an older one keeps the app's data.
    const newest = newestDebugBuild()
    if (newest) {
      if (newest.udid === udid) return
      log(`installing the build already on ${newest.name}`)
      simctl('install', udid, newest.app)
      return
    }
  }
  log('building the app for this simulator; the first time takes several minutes')
  const build = spawnSync('npx', ['expo', 'run:ios', '--device', udid, '--no-bundler'], {
    cwd: FRONTEND_DIR,
    stdio: 'inherit',
    env: { ...process.env, ...DEMO_ENV },
  })
  if (build.status !== 0) throw new Error('The build failed.')
}

/** Where a simulator keeps its debug build of the app, or null. Reads the disk, so it needn't be booted. */
function debugBuild(udid) {
  const installed = path.join(os.homedir(), 'Library/Developer/CoreSimulator/Devices', udid, 'data/Containers/Bundle/Application')
  if (!existsSync(installed)) return null
  const app = readdirSync(installed)
    .map((id) => path.join(installed, id, 'ToFi.app'))
    // A release build carries its JavaScript with it.
    .find((dir) => existsSync(dir) && !existsSync(path.join(dir, 'main.jsbundle')))
  return app ?? null
}

/** The most recent debug build on any simulator: copying it over takes seconds where building takes minutes. */
function newestDebugBuild() {
  return simulators()
    .map(({ udid, name }) => ({ udid, name, app: debugBuild(udid) }))
    .filter(({ app }) => app)
    .sort((a, b) => statSync(a.app).mtimeMs - statSync(b.app).mtimeMs)
    .at(-1)
}

/**
 * Starts the app fresh, pointed at the demo's Metro. Launch arguments last for that launch only, so
 * opening the app any other way afterwards is back to normal.
 */
export function launch(udid, args = []) {
  simctl('launch', '--terminate-running-process', udid, BUNDLE_ID, '-RCT_jsLocation', METRO_HOST, ...args)
}
