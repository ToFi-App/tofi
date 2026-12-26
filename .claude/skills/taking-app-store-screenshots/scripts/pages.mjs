#!/usr/bin/env node
/**
 * ToFi's App Store pages, built with the app-store-screenshots skill (../SKILL.md).
 *
 *   node pages.mjs setup     make the workspace, outside the repo
 *   node pages.mjs export    save every page at every App Store size
 *   node pages.mjs save      copy the pages' design back here, to commit
 */
import { spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SAVED = path.join(path.dirname(fileURLToPath(import.meta.url)), '../pages')
const WORKSPACE = process.env.TOFI_PAGES_DIR ?? path.join(os.homedir(), 'tofi-app-store-pages')
const DECK = 'app-store-screenshots.json'
const CAPTURES = 'screenshots/apple'

const at = (...parts) => path.join(WORKSPACE, ...parts)
const read = (file) => readFileSync(file, 'utf8')

function findTemplate() {
  const template = ['.claude', '.agents']
    .map((dir) => path.join(os.homedir(), dir, 'skills/app-store-screenshots/template'))
    .find((dir) => existsSync(dir))
  if (template) return template
  throw new Error(
    'The app-store-screenshots skill isn’t installed. Install it for your user, not inside the ToFi repo:\n\n' +
      '  npx skills add ParthJadhav/app-store-screenshots --global\n',
  )
}

function needWorkspace() {
  if (!existsSync(at(DECK))) throw new Error(`No workspace at ${WORKSPACE}. Run setup first.`)
}

/** Changes one place in the editor's code; `find` going missing means the skill has changed since. */
function patch(file, find, replacement) {
  const code = read(at(file))
  if (!code.includes(find)) throw new Error(`${file} has changed in the installed skill: "${find}" is gone. Update the patch in pages.mjs.`)
  writeFileSync(at(file), code.replace(find, () => replacement))
}

function setup() {
  const template = findTemplate()
  if (existsSync(WORKSPACE)) {
    needWorkspace()
    const same = read(at(DECK)) === read(path.join(SAVED, DECK))
    console.log(`${WORKSPACE} is already set up; left as it is.${same ? '' : ' Its pages differ from the ones saved in the repo.'}`)
    return
  }
  cpSync(template, WORKSPACE, { recursive: true })
  cpSync(SAVED, WORKSPACE, { recursive: true })

  // ToFi's own colours: the mint of Home's header and the app's teal.
  const themes = 'export const THEMES: Record<string, Theme> = {\n'
  const tofi = {
    id: 'tofi', name: 'ToFi', bg: '#EDF6F2', bgAlt: '#0B2B28', fg: '#10211E', fgAlt: '#EDF6F2',
    accent: '#0F766E', accentAlt: '#8FDCC9', muted: '#4B635E',
  }
  patch('src/lib/constants.ts', themes, `${themes}  tofi: ${JSON.stringify(tofi)},\n`)
  // The magnifier's dark backing shows as a grey hairline inside its white frame. Not pure white, or
  // the export can't tell a white part of a picture from one that never loaded.
  patch(
    'src/components/editor/scene-layers.tsx',
    'background: "#0f0f12",\n        boxShadow',
    'background: resolved ? "#fdfdfd" : "#0f0f12",\n        boxShadow',
  )

  const manager = spawnSync('bun', ['--version']).status === 0 ? 'bun' : 'npm'
  if (spawnSync(manager, ['install'], { cwd: WORKSPACE, stdio: 'inherit' }).status !== 0) throw new Error(`${manager} install failed.`)
  console.log(`Ready: ${WORKSPACE}`)
}

async function answers(url) {
  return fetch(url).then((r) => r.ok, () => false)
}

/** The editor's address: the one already open, or one started for this export. */
async function openEditor() {
  const lock = at('.next/dev/lock')
  const running = existsSync(lock) ? JSON.parse(read(lock)).appUrl : null
  if (running && (await answers(running))) return { url: running, close: () => {} }
  const url = 'http://127.0.0.1:3117'
  const next = spawn(process.execPath, [at('node_modules/next/dist/bin/next'), 'dev', '-H', '127.0.0.1', '-p', '3117'], {
    cwd: WORKSPACE,
    stdio: 'ignore',
  })
  for (let i = 0; i < 60; i++) {
    if (await answers(url)) return { url, close: () => next.kill() }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  next.kill()
  throw new Error('The editor didn’t start. Run "bun dev" in the workspace to see why.')
}

async function exportPages() {
  needWorkspace()
  const { chromium } = createRequire(at('package.json'))('playwright')
  const editor = await openEditor()
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
    await page.goto(editor.url)
    const button = page.getByRole('button', { name: 'Export bundle', exact: true })
    await button.waitFor()
    await page.waitForTimeout(2500) // The saved pages load after the editor appears.
    const saved = page.waitForEvent('download', { timeout: 60_000 }).catch(() => null)
    const failed = page.getByText('Export failed', { exact: true }).waitFor({ timeout: 60_000 }).then(() => 'failed', () => null)
    await button.click()
    const download = await Promise.race([saved, failed])
    if (!download || download === 'failed') {
      const said = await page.locator('[data-sonner-toast]').allInnerTexts()
      throw new Error(`The editor didn’t export: ${said.join(' ') || 'it said nothing for a minute.'}`)
    }

    const out = at('out/pages')
    rmSync(out, { recursive: true, force: true })
    mkdirSync(out, { recursive: true })
    await download.saveAs(at('out/pages.zip'))
    if (spawnSync('unzip', ['-q', at('out/pages.zip'), '-d', out]).status !== 0) throw new Error('Could not unzip the export.')

    const largest = path.join(out, 'ios/iphone/1320x2868/en')
    const files = readdirSync(largest).filter((f) => f.endsWith('.png')).sort()
    const html = at('out/overview.html')
    const images = files.map((f) => `<img src="${pathToFileURL(path.join(largest, f))}" width="360">`).join('')
    writeFileSync(html, `<!doctype html><body style="margin:0;display:flex;gap:12px;width:max-content">${images}</body>`)
    const sheet = await browser.newPage()
    await sheet.goto(pathToFileURL(html).href)
    await sheet.locator('body').screenshot({ path: at('out/overview.png') })
    rmSync(html)
    console.log(`${files.length} pages in ${out}\nAll together: ${at('out/overview.png')}`)
  } finally {
    await browser.close()
    editor.close()
  }
}

/** The design and ToFi's own images: not the app's pictures, which demo mode takes again. */
function save() {
  needWorkspace()
  const template = path.join(findTemplate(), 'public')
  rmSync(path.join(SAVED, 'public'), { recursive: true, force: true })
  cpSync(at(DECK), path.join(SAVED, DECK))
  for (const file of readdirSync(at('public'), { recursive: true, withFileTypes: true })) {
    if (!file.isFile() || file.name === '.DS_Store') continue
    const full = path.join(file.parentPath, file.name)
    const name = path.relative(at('public'), full)
    if (name.startsWith(CAPTURES) || existsSync(path.join(template, name))) continue
    cpSync(full, path.join(SAVED, 'public', name))
  }
  console.log(`Saved to ${path.normalize(SAVED)}`)
}

const commands = { setup, export: exportPages, save }
try {
  const run = commands[process.argv[2]]
  if (!run) throw new Error(`Use one of: ${Object.keys(commands).join(', ')}`)
  await run()
} catch (error) {
  console.error(error.message)
  process.exit(1)
}
