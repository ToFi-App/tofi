/**
 * Where everything on the recap's 9:16 share picture goes. The picture is drawn as an SVG so it
 * can be turned into a PNG with react-native-svg, which is already in the app, rather than a
 * view-capture module that would need a new native build. SVG text can't measure or wrap itself,
 * so this does it, with per-font average character widths. Those are a little generous on
 * purpose: a line that ends early looks fine, and one that runs off the edge doesn't.
 *
 * Pure and free of React so it can be unit-tested, and drawn outside the app for a preview.
 */

export const SHARE_IMAGE_WIDTH = 360
export const SHARE_IMAGE_HEIGHT = 640
const PAD_X = 30
const CONTENT_WIDTH = SHARE_IMAGE_WIDTH - PAD_X * 2

export type ShareFont = 'display' | 'sans' | 'sansSemi'

/** Average advance per character, as a fraction of the font size. */
const CHAR_WIDTH: Record<ShareFont, number> = { display: 0.58, sans: 0.54, sansSemi: 0.56 }

export interface ShareText {
  text: string
  x: number
  /** Baseline. */
  y: number
  size: number
  font: ShareFont
  anchor: 'start' | 'end'
  opacity: number
  letterSpacing?: number
}

/** A label, its value, and an optional number after the value that's drawn brighter than it. */
export type ShareRow = [label: string, value: string, detail?: string]

export interface ShareImageLayout {
  texts: ShareText[]
  /** Hairlines above each row, as y positions running the content width. */
  rules: number[]
  /** Where the app icon's wallet goes, by the wordmark. */
  logo: { x: number; y: number; height: number }
  x1: number
  x2: number
}

/** Greedy word wrap to `maxChars` a line; a word longer than a line is cut with an ellipsis. */
export function wrapText(text: string, maxChars: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const w = clip(word, maxChars)
    if (!line) line = w
    else if (line.length + 1 + w.length <= maxChars) line += ` ${w}`
    else {
      lines.push(line)
      line = w
    }
  }
  if (line) lines.push(line)
  return lines
}

/** Cuts `text` to `maxChars`, ending in an ellipsis when it had to. */
export function clip(text: string, maxChars: number): string {
  const chars = Array.from(text)
  return chars.length <= maxChars ? text : `${chars.slice(0, Math.max(1, maxChars - 1)).join('').trimEnd()}…`
}

/** Bricolage Grotesque SemiBold's own advances for what a row's number is made of, as a fraction of the size. */
const DISPLAY_ADVANCE: Record<string, number> = {
  '0': 0.661, '1': 0.333, '2': 0.593, '3': 0.6, '4': 0.609, '5': 0.604, '6': 0.652, '7': 0.501, '8': 0.65, '9': 0.646,
  '%': 0.962, '+': 0.522, '-': 0.345, '−': 0.522, '×': 0.522, '.': 0.215, ',': 0.18, '$': 0.636, '•': 0.299, ' ': 0.238,
}

/** How wide a row's number draws, so the faded name can end just before it. */
export function displayWidth(text: string, size: number): number {
  return Array.from(text).reduce((sum, ch) => sum + (DISPLAY_ADVANCE[ch] ?? CHAR_WIDTH.display) * size, 0)
}

function charsFor(width: number, size: number, font: ShareFont): number {
  return Math.floor(width / (size * CHAR_WIDTH[font]))
}

export function layoutShareImage({
  year,
  emoji,
  title,
  blurb,
  rows,
}: {
  year: number
  emoji: string
  title: string
  blurb: string
  /** Values arrive already masked when amounts are hidden. */
  rows: ShareRow[]
}): ShareImageLayout {
  const texts: ShareText[] = []
  const rules: number[] = []

  texts.push({ text: `MY ${year} IN TOFI`, x: PAD_X, y: 72, size: 15, font: 'display', anchor: 'start', opacity: 0.85, letterSpacing: 1.8 })

  // Bottom up: the wordmark, then the rows above it.
  const footerY = SHARE_IMAGE_HEIGHT - 40
  const logo = { x: PAD_X, y: footerY - 14, height: 17 }
  texts.push({ text: 'tofi', x: PAD_X + logo.height * (751 / 559) + 7, y: footerY, size: 15, font: 'display', anchor: 'start', opacity: 0.9 })
  const ROW = 40
  const rowsTop = footerY - 26 - rows.length * ROW
  rows.forEach(([label, value, detail], i) => {
    const top = rowsTop + i * ROW
    rules.push(top)
    const baseline = top + 26
    const labelText = clip(label, 16)
    texts.push({ text: labelText, x: PAD_X, y: baseline, size: 15, font: 'sansSemi', anchor: 'start', opacity: 1 })
    // Whatever's left of the row once the label and a gap are taken.
    const valueWidth = CONTENT_WIDTH - Array.from(labelText).length * 15 * CHAR_WIDTH.sansSemi - 16
    const room = charsFor(valueWidth, 15, 'display')
    if (detail) {
      // Two texts, each anchored on its own: the number at the edge, the faded name ending a gap
      // before it. The name gives way, so the count or percentage always survives.
      const detailWidth = displayWidth(detail, 15)
      const nameRoom = charsFor(valueWidth - detailWidth - 7, 15, 'display')
      texts.push({ text: detail, x: SHARE_IMAGE_WIDTH - PAD_X, y: baseline, size: 15, font: 'display', anchor: 'end', opacity: 1 })
      texts.push({ text: clip(value, Math.max(1, nameRoom)), x: SHARE_IMAGE_WIDTH - PAD_X - detailWidth - 7, y: baseline, size: 15, font: 'display', anchor: 'end', opacity: 0.6 })
    } else {
      texts.push({ text: clip(value, room), x: SHARE_IMAGE_WIDTH - PAD_X, y: baseline, size: 15, font: 'display', anchor: 'end', opacity: 1 })
    }
  })

  // The personality, centred in the space between the kicker and the rows.
  const TITLE = 40
  const BLURB = 16
  const titleLines = wrapText(title, charsFor(CONTENT_WIDTH, TITLE, 'display')).slice(0, 3)
  const blurbLines = wrapText(blurb, charsFor(CONTENT_WIDTH, BLURB, 'sans')).slice(0, 5)
  const emojiH = 84
  const titleH = titleLines.length * TITLE * 1.08
  const blurbH = blurbLines.length * BLURB * 1.45
  const blockH = emojiH + 14 + titleH + 14 + blurbH
  const spaceTop = 96
  let y = spaceTop + Math.max(0, (rowsTop - 16 - spaceTop - blockH) / 2)

  texts.push({ text: emoji, x: PAD_X, y: y + 72, size: 72, font: 'sans', anchor: 'start', opacity: 1 })
  y += emojiH + 14
  for (const line of titleLines) {
    y += TITLE * 1.08
    texts.push({ text: line, x: PAD_X, y: y - TITLE * 0.2, size: TITLE, font: 'display', anchor: 'start', opacity: 1, letterSpacing: -TITLE * 0.03 })
  }
  y += 14
  for (const line of blurbLines) {
    y += BLURB * 1.45
    texts.push({ text: line, x: PAD_X, y: y - BLURB * 0.35, size: BLURB, font: 'sans', anchor: 'start', opacity: 0.9 })
  }

  return { texts, rules, logo, x1: PAD_X, x2: SHARE_IMAGE_WIDTH - PAD_X }
}
