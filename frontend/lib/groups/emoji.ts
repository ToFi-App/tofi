/**
 * Picking a group's emoji from the system keyboard: whatever lands in the hidden field, keep only
 * the last emoji typed — letters, spaces and punctuation are dropped. Done by hand over code points
 * rather than with Intl.Segmenter or \p{…} regexes, which Hermes doesn't reliably support.
 *
 * An emoji here is one picture as the keyboard inserts it: a base pictograph with any skin tone,
 * variation selector or keycap mark, joined sequences (👨‍👩‍👧, 🏳️‍🌈), and flags (two regional
 * indicators).
 */

const ZWJ = 0x200d
const VS16 = 0xfe0f
const KEYCAP = 0x20e3

function isRegionalIndicator(cp: number): boolean {
  return cp >= 0x1f1e6 && cp <= 0x1f1ff
}

function isModifier(cp: number): boolean {
  return cp === VS16 || cp === KEYCAP || (cp >= 0x1f3fb && cp <= 0x1f3ff) || (cp >= 0xe0020 && cp <= 0xe007f)
}

/** A code point that starts an emoji picture on its own. */
export function isPictograph(cp: number): boolean {
  return (
    (cp >= 0x1f000 && cp <= 0x1faff) ||
    (cp >= 0x2600 && cp <= 0x27bf) ||
    (cp >= 0x2300 && cp <= 0x23ff) ||
    (cp >= 0x2b00 && cp <= 0x2bff) ||
    (cp >= 0x2190 && cp <= 0x21ff) ||
    cp === 0x00a9 ||
    cp === 0x00ae ||
    cp === 0x203c ||
    cp === 0x2049 ||
    cp === 0x2122 ||
    cp === 0x2139 ||
    cp === 0x3030 ||
    cp === 0x303d ||
    cp === 0x3297 ||
    cp === 0x3299
  )
}

/** The last emoji in `text`, whole, or null when there isn't one. */
export function lastEmoji(text: string): string | null {
  const cps = Array.from(text).map((ch) => ch.codePointAt(0)!)
  let end = cps.length - 1
  // Skip trailing non-emoji characters: a letter typed after the emoji doesn't count.
  while (end >= 0 && !isPictograph(cps[end]) && !isModifier(cps[end]) && !isRegionalIndicator(cps[end])) end--
  if (end < 0) return null

  // Flags: a pair of regional indicators.
  if (isRegionalIndicator(cps[end])) {
    if (end >= 1 && isRegionalIndicator(cps[end - 1])) return String.fromCodePoint(cps[end - 1], cps[end])
    return null
  }

  // Walk back over modifiers to the base, then over any zero-width-joined pictographs before it.
  let start = end
  while (start >= 0 && isModifier(cps[start])) start--
  if (start < 0) return null
  // A keycap (1️⃣) is a digit, # or * with a keycap mark after it.
  const isKeycap = cps.slice(start + 1, end + 1).includes(KEYCAP) && /[0-9#*]/.test(String.fromCodePoint(cps[start]))
  if (!isPictograph(cps[start]) && !isKeycap) return null
  while (start >= 2 && cps[start - 1] === ZWJ) {
    let prev = start - 2
    while (prev >= 0 && isModifier(cps[prev])) prev--
    if (prev < 0 || !isPictograph(cps[prev])) break
    start = prev
  }
  return String.fromCodePoint(...cps.slice(start, end + 1))
}

/** Whether a stored group icon is an emoji (as opposed to no icon, or an older category slug). */
export function isEmojiIcon(icon: string | null | undefined): icon is string {
  return !!icon && lastEmoji(icon) === icon
}
