#!/usr/bin/env node
/**
 * Takes the App Store screenshots: opens the app once in demo mode, steps it through the scenes in
 * lib/demo/scenes.ts and saves each one (docs/demo-mode.md).
 *
 *   npm run screenshots
 *   npm run screenshots -- 03-calendar 04-group
 *   npm run screenshots -- /settings              any page, by its address
 *   npm run screenshots -- --here split-dinner    whatever the open demo is showing now
 *   npm run screenshots -- --device "iPhone 17 Pro"
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { FRONTEND_DIR, launch, log, option, pickSimulator, prepareSimulator, simctl, sleep, startMetro } from './demo-app.mjs'

/** How long to wait for the app's next request: the first has to wait for Metro to bundle the app. */
const FIRST_SCENE_MS = 120_000
const SCENE_MS = 60_000

const ALL_SCENES = [...readFileSync(path.join(FRONTEND_DIR, 'lib/demo/scenes.ts'), 'utf8').matchAll(/^  '(\d\d-[a-z-]+)':/gm)].map((m) => m[1])

/**
 * Hands the app one scene at a time. It asks for the next once the last is on screen, so each
 * request after the first is the moment to take a picture; an empty answer means that was the last.
 */
function takeAll(server, scenes, start, takePicture) {
  return new Promise((resolve, reject) => {
    let at = -1
    let timer = null
    const wait = (ms) => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        const waitingFor = at === -1 ? 'the app never opened' : `${scenes[at]} never came up`
        reject(new Error(`${waitingFor}. Check the simulator for an error; a missing native module means it needs --build.`))
      }, ms)
    }
    server.on('request', (_request, response) => {
      try {
        if (at >= 0) takePicture(scenes[at])
        at += 1
        response.end(scenes[at] ?? '')
        if (at < scenes.length) return wait(SCENE_MS)
        clearTimeout(timer)
        resolve()
      } catch (error) {
        clearTimeout(timer)
        reject(error)
      }
    })
    wait(FIRST_SCENE_MS)
    start()
  })
}

/** Where the App Store pages are designed, outside the repo (the taking-app-store-screenshots skill sets it up). */
const PAGES_DIR = process.env.TOFI_PAGES_DIR ?? path.join(os.homedir(), 'tofi-app-store-pages')

/**
 * Pro Max pictures go straight to the App Store pages, whose phone frame is that size. Fixed names,
 * so a new picture replaces the old one on its page.
 */
function folderFor({ name }) {
  const folder =
    /Pro Max$/.test(name) && existsSync(PAGES_DIR)
      ? path.join(PAGES_DIR, 'public/screenshots/apple/iphone/en')
      : path.join(FRONTEND_DIR, 'screenshots', name.replaceAll(' ', '-'))
  mkdirSync(folder, { recursive: true })
  return folder
}

/** `/net-worth/holding` is saved as `net-worth-holding`. */
const fileName = (scene) => scene.replace(/^\/|\?.*$/g, '').replaceAll('/', '-') || 'home'

function takePicture({ udid }, folder, scene) {
  simctl('io', udid, 'screenshot', '--type=png', '--mask=ignored', path.join(folder, `${fileName(scene)}.png`))
  log(fileName(scene))
}

function tidyStatusBar({ udid }) {
  simctl(
    'status_bar', udid, 'override', '--time', '9:41', '--dataNetwork', 'wifi', '--wifiMode', 'active', '--wifiBars', '3',
    '--cellularMode', 'active', '--cellularBars', '4', '--batteryState', 'discharging', '--batteryLevel', '100',
  )
}

let metro = null
let simulator = null
const server = http.createServer()

function cleanUp() {
  server.close()
  metro?.kill('SIGTERM')
  if (simulator) {
    try {
      simctl('status_bar', simulator.udid, 'clear')
    } catch {
      // The simulator was closed meanwhile, which clears it too.
    }
  }
}
process.on('SIGINT', () => {
  cleanUp()
  process.exit(130)
})

try {
  const device = option('device')
  const here = option('here')
  const asked = process.argv.slice(2).filter((arg) => !arg.startsWith('--') && arg !== device && arg !== here)
  const unknown = asked.filter((name) => !name.startsWith('/') && !ALL_SCENES.includes(name))
  if (unknown.length > 0) throw new Error(`No scene named ${unknown.join(', ')}. There are: ${ALL_SCENES.join(', ')}`)
  // Scenes in the file's order, as each is written to follow the ones above it; then any addresses.
  const scenes = asked.length > 0 ? [...ALL_SCENES.filter((name) => asked.includes(name)), ...asked.filter((name) => name.startsWith('/'))] : ALL_SCENES

  const picked = pickSimulator()
  const folder = folderFor(picked)
  if (process.argv.includes('--here')) {
    if (!here || here.startsWith('--')) throw new Error('Name the picture: --here split-dinner')
    if (picked.state !== 'Booted') throw new Error(`${picked.name} isn't open. Start the demo with npm run demo first.`)
    simulator = picked
    tidyStatusBar(simulator)
    await sleep(500)
    takePicture(simulator, folder, here)
  } else {
    prepareSimulator(picked)
    simulator = picked
    // CI turns off live reload, whose blue "Refreshing…" banner would cover the top of the pictures.
    metro = await startMetro({ stdio: 'ignore', env: { CI: '1' } })
    tidyStatusBar(simulator)
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const sceneUrl = `http://127.0.0.1:${server.address().port}/`
    await takeAll(
      server,
      scenes,
      () => launch(simulator.udid, ['-demoSceneUrl', sceneUrl]),
      (scene) => takePicture(simulator, folder, scene),
    )
  }
  log(`saved to ${path.relative(process.cwd(), folder)}`)
  cleanUp()
  process.exit(0)
} catch (error) {
  log(`\x1b[31m${error.message}\x1b[0m`)
  cleanUp()
  process.exit(1)
}
