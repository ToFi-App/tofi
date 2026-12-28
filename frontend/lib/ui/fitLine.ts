/** A type style with its sizes set, such as newTabsType's and paywallType's. */
export interface LineType {
  fontFamily: string
  fontSize: number
  lineHeight: number
  letterSpacing: number
}

/** How wide Bricolage Grotesque's characters are, as shares of the font size, a little over rather than under. */
function characterWidth(character: string): number {
  if (/[iIjJl|•]/.test(character)) return 0.31
  if (/[,.’':;!\s]/.test(character)) return 0.25
  if (/[frt-]/.test(character)) return 0.43
  if (/[mwMW%—]/.test(character)) return 0.97
  if (/[A-Z]/.test(character)) return 0.7
  // Figures too, a 1 included: they're often set all one width.
  return 0.63
}

/** About how wide the longest line of `text` is drawn. Judged from its characters, so it's known before layout. */
export function lineWidth(text: string, { fontSize, letterSpacing }: Pick<LineType, 'fontSize' | 'letterSpacing'>): number {
  return Math.max(...text.split('\n').map((line) => [...line].reduce((sum, c) => sum + characterWidth(c) * fontSize + letterSpacing, 0)))
}

/** `type`, or smaller all round where `text` wouldn't fit `room` at the phone's text size. */
export function fitLine<T extends LineType>(text: string, type: T, room: number, fontScale: number): T {
  const scale = Math.min(1, room / (lineWidth(text, type) * fontScale))
  if (scale === 1) return type
  return { ...type, fontSize: type.fontSize * scale, lineHeight: type.lineHeight * scale, letterSpacing: type.letterSpacing * scale }
}
