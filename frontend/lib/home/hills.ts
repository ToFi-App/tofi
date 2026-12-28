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
}

/** How high the hill's outline is, down from the top, at every STEP across: what outline draws. */
export function ridgeLine({ heights, width, baseY, rise, seed }: Omit<Ridge, 'floorY'>): number[] {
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
  const line: number[] = []
  for (let x = 0; x <= width + STEP; x += STEP) {
    const at = Math.min(x, width)
    line.push(baseY - rise * heightAt(at) - roughness * wobble(at))
  }
  return line
}

/** A line as the outline of a hill, closed along the floor. */
export function outline(line: number[], width: number, floorY: number): string {
  'worklet'
  if (width <= 0) return ''
  let path = `M 0 ${floorY}`
  for (let i = 0; i < line.length; i++) path += ` L ${Math.min(i * STEP, width).toFixed(1)} ${line[i].toFixed(1)}`
  return `${path} L ${width} ${floorY} Z`
}

/** A month of spending as the outline of a hill. */
export function ridgePath({ floorY, ...ridge }: Ridge): string {
  return ridge.width <= 0 ? '' : outline(ridgeLine(ridge), ridge.width, floorY)
}

/** How much of the time the last day waits for the first, when hills grow. */
const LAG = 0.55

/** A line partway from one shape to another, `progress` 0 to 1: the 1st goes first and the last day last. */
export function growing(from: number[], to: number[], progress: number): number[] {
  'worklet'
  const line: number[] = []
  for (let i = 0; i < to.length; i++) {
    const across = i / Math.max(1, to.length - 1)
    const own = Math.min(1, Math.max(0, (progress - across * LAG) / (1 - LAG)))
    line.push(from[i] + (to[i] - from[i]) * (1 - (1 - own) ** 3))
  }
  return line
}
