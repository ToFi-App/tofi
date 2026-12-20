// Screenshots pages of the running Expo web app at iPhone size (390x844, 2x).
//
//   node screenshot.js <outDir> name=<path>[@x,y,w,h] ...
//   node screenshot.js /tmp/shots 'calendar=/dev-preview?mode=net@0,10,390,430' 'sheet=/dev-preview?sheet=1'
//
// The optional @x,y,w,h crops to that CSS-pixel box. Page errors are printed, so a blank or broken
// page shows up here rather than only in the image. Look at every image before sending it.
const { chromium } = require('playwright')
const path = require('path')

const [outDir, ...specs] = process.argv.slice(2)
if (!outDir || specs.length === 0) {
  console.error('usage: node screenshot.js <outDir> name=<path>[@x,y,w,h] ...')
  process.exit(2)
}
const base = process.env.PREVIEW_BASE_URL || 'http://localhost:8081'

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  for (const spec of specs) {
    const [name, rest] = spec.split(/=(.*)/s)
    const [route, box] = rest.split('@')
    const clip = box ? Object.fromEntries(box.split(',').map(Number).map((v, i) => [['x', 'y', 'width', 'height'][i], v])) : undefined
    await page.goto(base + route, { waitUntil: 'networkidle', timeout: 180000 })
    await page.waitForTimeout(2500) // fonts, sheet entrance animations
    const file = path.join(outDir, `${name}.png`)
    await page.screenshot({ path: file, clip })
    console.log(file)
  }
  if (errors.length) console.log(`page errors:\n- ${[...new Set(errors)].join('\n- ')}`)
  await browser.close()
})().catch((err) => {
  console.error(err)
  process.exit(1)
})
