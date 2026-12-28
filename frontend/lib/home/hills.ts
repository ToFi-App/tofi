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
  /** How uneven its outline is, in points. Left out, it goes with the rise. */
  roughness?: number
  /** For heights already spread over their days: joined up as they are, where spreading them again puts a bump on each. */
  isSpread?: boolean
}

/** A month of spending as the outline of a hill, closed along the floor. */
export function ridgePath({ heights, width, baseY, rise, floorY, seed, roughness = 6 + rise * 0.22, isSpread = false }: Ridge): string {
  if (width <= 0) return ''
  const wobble = terrain(seed)
  const lastDay = Math.max(1, heights.length - 1)
  const heightAt = (x: number) => {
    const day = (x / width) * lastDay
    if (isSpread) {
      const before = Math.min(heights.length - 1, Math.floor(day))
      const after = Math.min(heights.length - 1, before + 1)
      return heights[before] + (heights[after] - heights[before]) * (day - before)
    }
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

/** How far round each ridge is turned, as a share of its month: uneven, so no two neighbours line up. */
const TURNS = [0.12, 0.58, 0.34, 0.8, 0.22, 0.66]
/** How much of a ridge is the month itself; the rest is the land it lies on. */
const OWN = 0.5
/** How far a day spreads into those beside it here, in days: from this far off a big one is a hill, not a spike. */
const HAZE = 3

/**
 * One month's heights for a view of several behind each other. Left as they are, months stack up as one line drawn over
 * and over: they all open with the rent. So each is turned to start on a different day, every other one is seen from
 * its far side, and each lies on broad land of its own. Its peaks are still its biggest days. Each then takes the whole
 * range from 0 to 1, so every one has a summit and a valley and none is a level strip.
 */
export function ridgeInView(heights: number[], index: number): number[] {
  const count = heights.length
  if (count === 0) return []
  const turn = Math.round(TURNS[index % TURNS.length] * count)
  const seen = index % 2 === 0 ? heights : [...heights].reverse()
  // Round the end of the month and on from its start, since a turned one has its join in the middle.
  const soft = (day: number) => {
    let total = 0
    let weights = 0
    for (let off = -HAZE * 2; off <= HAZE * 2; off++) {
      const weight = Math.exp(-(off ** 2) / (2 * HAZE ** 2))
      total += weight * seen[(day + off + count * 2) % count]
      weights += weight
    }
    return total / weights
  }
  const smooth = seen.map((_, day) => soft(day))
  // Spreading lowers it; put back to the height of its biggest day.
  const lift = Math.max(...seen) / Math.max(0.001, ...smooth)
  const heightsOnLand = seen.map((_, i) => {
    const across = i / Math.max(1, count - 1)
    // One or two wide hills across the page, set differently for each ridge.
    const land = 0.5 + 0.36 * Math.sin(across * Math.PI * (2.1 + (index % 3) * 0.55) + index * 2.3) + 0.14 * Math.sin(across * Math.PI * 5.2 + index * 4.1)
    return OWN * smooth[(i + turn) % count] * lift + (1 - OWN) * land
  })
  const lowest = Math.min(...heightsOnLand)
  const range = Math.max(0.001, Math.max(...heightsOnLand) - lowest)
  return heightsOnLand.map((height) => (height - lowest) / range)
}
