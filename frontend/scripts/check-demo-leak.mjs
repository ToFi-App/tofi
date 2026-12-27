#!/usr/bin/env node
/**
 * Fails if any of demo mode is in a release bundle. Bundles the app the way a release does, with
 * the demo setting on as the worst case, and looks for text only demo code has.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DEMO_ENV, FRONTEND_DIR } from './demo-app.mjs'

/**
 * One from each part of it: the server, sign-in, scenes, and the runner. The made-up data itself
 * (lib/sampleData) is meant to be there: the tour plays on it.
 */
const DEMO_TEXT = ['Demo mode has no answer', 'alex@example.com', '01-home', 'demoSceneUrl']
/** In every bundle, so finding it proves the search can find things. */
const APP_TEXT = 'ledge-transaction-cache'

const output = mkdtempSync(path.join(os.tmpdir(), 'tofi-demo-leak-'))
let failure = null
try {
  // --no-bytecode keeps the bundle as searchable text.
  const args = ['expo', 'export', '--platform', 'ios', '--output-dir', output, '--no-bytecode', '--clear']
  const run = spawnSync('npx', args, {
    cwd: FRONTEND_DIR,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, ...DEMO_ENV, EXPO_PUBLIC_API_URL: 'https://demo.invalid' },
  })
  if (run.status !== 0) throw new Error('The bundle failed to build.')

  const bundle = readdirSync(output, { recursive: true })
    .filter((file) => file.endsWith('.js'))
    .map((file) => readFileSync(path.join(output, file), 'utf8'))
    .join('\n')
  if (!bundle.includes(APP_TEXT)) throw new Error('Could not search the bundle: text the app always has is missing.')
  const found = DEMO_TEXT.filter((text) => bundle.includes(text))
  if (found.length > 0) throw new Error(`Demo mode is in the release bundle. Found: ${found.join(', ')}`)
} catch (error) {
  failure = error
} finally {
  rmSync(output, { recursive: true, force: true })
}

console.log(failure ? `\x1b[31m${failure.message}\x1b[0m` : 'No demo code in the release bundle.')
process.exit(failure ? 1 : 0)
