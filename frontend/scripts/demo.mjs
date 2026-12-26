#!/usr/bin/env node
/**
 * Runs the app in demo mode on a simulator: made-up data, no server, no sign-in (docs/demo-mode.md).
 *
 *   npm run demo
 *   npm run demo -- --device "iPhone 17 Pro"
 *   npm run demo -- --build     rebuild the native app first
 */
import { launch, log, pickSimulator, prepareSimulator, startMetro } from './demo-app.mjs'

try {
  const simulator = pickSimulator()
  prepareSimulator(simulator)
  // stdio inherit: Metro's keys (r to reload) need the real terminal.
  const metro = await startMetro({ stdio: 'inherit' })
  launch(simulator.udid)
  log(`demo mode is open on ${simulator.name}`)
  metro?.on('exit', (code) => process.exit(code ?? 0))
} catch (error) {
  log(`\x1b[31m${error.message}\x1b[0m`)
  process.exit(1)
}
