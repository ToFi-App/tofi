/** Below this a colour is a true grey, with no hue to bring out. */
const GREY = 0.05
/** The least a colour is saturated once it's drawn large, where a slate reads as switched off. */
const LEAST_SATURATION = 0.5

function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}

function toHex(h: number, s: number, l: number): string {
  const c = (n: number) => {
    const k = (n + h / 30) % 12
    const value = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(value * 255).toString(16).padStart(2, '0')
  }
  return `#${c(0)}${c(8)}${c(4)}`.toUpperCase()
}

/**
 * A category's colour as a light-to-deep pair for drawing large, as on a chart. The hue stays its own, so it's
 * still the colour its icon and its calendar days wear; a dull one is brought up to where it holds its place.
 */
export function vividPair(hex: string): [light: string, deep: string] {
  const [h, s, l] = toHsl(hex)
  const saturation = s < GREY ? s : Math.max(LEAST_SATURATION, s)
  // The light end leans a little towards the next hue round, which keeps a gradient from looking washed out.
  return [toHex((h + 350) % 360, saturation, Math.min(0.78, l + 0.16)), toHex(h, saturation, Math.max(0.4, Math.min(0.58, l)))]
}
