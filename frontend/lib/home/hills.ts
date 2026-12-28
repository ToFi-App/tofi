/** How far a day's spending spreads into the days beside it, in days: wide enough that a peak has slopes. */
const SPREAD = 1.4
/** Flattens the range, or a month's rent leaves every other day level ground. */
const CURVE = 0.55
/** Pixels between the points of a ridge. */
const STEP = 3
/** How far in from each side the month starts and ends, as a share of the width, so a first-of-the-month hill has both slopes. */
const INSET = 0.08

/** A repeatable wobble, about -0.5 to 0.5, so a ridge reads as land rather than as a drawn curve. */
function terrain(seed: number) {
  const at = (i: number) => {
    const value = Math.sin((i + 1) * 127.1 * seed) * 43758.5453
    return value - Math.floor(value)
  }
  return (x: number) => {
    let total = 0
    let size = 1
    let frequency = 0.02
    for (let octave = 0; octave < 5; octave++) {
      const p = x * frequency + octave * 37
      const i = Math.floor(p)
      const u = p - i
      const eased = u * u * (3 - 2 * u)
      total += size * (at(i) * (1 - eased) + at(i + 1) * eased - 0.5)
      size /= 2
      frequency *= 2.1
    }
    return total
  }
}

/**
 * The day that reaches full height, over every month being drawn so the ridges compare. Not simply the biggest:
 * rent would then be the only hill in the month. It's twice an ordinary big day, and anything past it is as tall.
 */
export function fullHeightDay(months: number[][]): number {
  const spent = months.flat().filter((amount) => amount > 0).sort((a, b) => a - b)
  if (spent.length === 0) return 0
  const bigDay = spent[Math.floor((spent.length - 1) * 0.8)]
  return Math.min(spent[spent.length - 1], bigDay * 2)
}

/** Each day's height, 0 to 1, against the day that reaches full height. */
export function dayHeights(days: number[], fullHeight: number): number[] {
  return days.map((amount) => (fullHeight > 0 && amount > 0 ? Math.min(1, amount / fullHeight) ** CURVE : 0))
}

interface Ridge {
  /** Heights from dayHeights, first day to last. */
  heights: number[]
  width: number
  /** Where the ridge stands with nothing spent. */
  baseY: number
  /** How far the biggest day rises above that. */
  rise: number
  /** Bottom of the drawing. */
  floorY: number
  seed: number
}

/** A month of spending as the outline of a hill, closed along the floor. */
export function ridgePath({ heights, width, baseY, rise, floorY, seed }: Ridge): string {
  if (width <= 0) return ''
  const wobble = terrain(seed)
  const roughness = 6 + rise * 0.22
  const lastDay = Math.max(1, heights.length - 1)
  const heightAt = (x: number) => {
    const day = ((x / width - INSET) / (1 - 2 * INSET)) * lastDay
    // The tallest slope over this point rather than an average, so a peak reaches its day's own height.
    let height = 0
    for (let i = 0; i < heights.length; i++) {
      height = Math.max(height, heights[i] * Math.exp(-((day - i) ** 2) / (2 * SPREAD ** 2)))
    }
    return height
  }
  let path = `M 0 ${floorY}`
  for (let x = 0; x <= width + STEP; x += STEP) {
    const at = Math.min(x, width)
    path += ` L ${at.toFixed(1)} ${(baseY - rise * heightAt(at) - roughness * wobble(at)).toFixed(1)}`
  }
  return `${path} L ${width} ${floorY} Z`
}
