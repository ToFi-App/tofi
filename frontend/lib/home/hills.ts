/** How far a day's spending spreads into the days beside it, in days: wide enough that a peak has slopes. */
const SPREAD = 1.4
/** Narrows the range: rent still stands over the month, with low hills after it rather than level ground. */
const CURVE = 0.55
/** Pixels between the points of a ridge. */
const STEP = 3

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

/** Each day's height, 0 to 1, against the biggest day of every month being drawn, so the ridges compare. */
export function dayHeights(days: number[], biggest: number): number[] {
  return days.map((amount) => (biggest > 0 && amount > 0 ? Math.min(1, amount / biggest) ** CURVE : 0))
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
  /** How much higher the land under it lies at the right than at the left. Less than `rise`. */
  climb?: number
}

/** How far across the land starts to climb, as a share of the width. */
const CLIMB_FROM = 0.35

/** A month of spending as the outline of a hill, closed along the floor. */
export function ridgePath({ heights, width, baseY, rise, floorY, seed, climb = 0 }: Ridge): string {
  if (width <= 0) return ''
  const wobble = terrain(seed)
  const roughness = 6 + rise * 0.22
  const lastDay = Math.max(1, heights.length - 1)
  const heightAt = (x: number) => {
    const day = (x / width) * lastDay
    // The tallest slope over this point rather than an average, so a peak reaches its day's own height.
    let height = 0
    for (let i = 0; i < heights.length; i++) {
      height = Math.max(height, heights[i] * Math.exp(-((day - i) ** 2) / (2 * SPREAD ** 2)))
    }
    return height
  }
  const landAt = (x: number) => {
    const across = Math.max(0, (x / width - CLIMB_FROM) / (1 - CLIMB_FROM))
    return climb * across * across * (3 - 2 * across)
  }
  let path = `M 0 ${floorY}`
  for (let x = 0; x <= width + STEP; x += STEP) {
    const at = Math.min(x, width)
    // A day stands on the land in what's left of the rise, so a dear one late in the month is no taller than on the 1st.
    const land = landAt(at)
    path += ` L ${at.toFixed(1)} ${(baseY - land - (rise - land) * heightAt(at) - roughness * wobble(at)).toFixed(1)}`
  }
  return `${path} L ${width} ${floorY} Z`
}
