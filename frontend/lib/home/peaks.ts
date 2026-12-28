interface Point {
  x: number
  y: number
}

/** A summit: how far across the scene it is and how far up, both 0 to 1. */
export type Summit = readonly [across: number, up: number]

interface Range {
  /** Left to right. */
  summits: readonly Summit[]
  /** How far down the passes between summits drop, against the lower of the two: 0 is the ground. */
  pass: number
  width: number
  height: number
  seed: number
}

/** A repeatable -0.5 to 0.5. */
function chance(i: number, seed: number): number {
  const value = Math.sin((i + 1) * 78.2 + seed * 41.7) * 43758.5453
  return value - Math.floor(value) - 0.5
}

/** Breaks a slope into rock: straight runs of uneven length, each a little off the line from top to bottom. */
function slope(from: Point, to: Point, seed: number): Point[] {
  const steps = Math.max(2, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 26))
  const rough = Math.min(9, Math.abs(to.y - from.y) * 0.1)
  return Array.from({ length: steps - 1 }, (_, i) => {
    const t = (i + 1 + chance(i, seed) * 0.5) / steps
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t + chance(i + 20, seed) * rough * 2 }
  })
}

const join = (points: Point[]) => points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L ')

/**
 * A range of sharp peaks as an outline, closed along the bottom, and the sides of them turned away from the light: from
 * each summit down its right slope and back up a broken line inside it.
 */
export function rangePaths({ summits, pass, width, height, seed }: Range): { outline: string; shade: string } {
  if (width <= 0) return { outline: '', shade: '' }
  const tops = summits.map(([across, up]) => ({ x: across * width, y: height * (1 - up) }))
  const passes = tops.slice(1).map((top, i) => {
    const lower = Math.max(top.y, tops[i].y)
    return { x: (top.x + tops[i].x) / 2 + chance(i, seed) * 24, y: lower + (height - lower) * (1 - pass) }
  })
  const line: Point[] = []
  const shades: string[] = []
  tops.forEach((top, i) => {
    line.push(top)
    const foot = passes[i] ?? { x: width + 40, y: height }
    const right = slope(top, foot, seed + i * 3)
    line.push(...right)
    if (passes[i]) line.push(passes[i], ...slope(passes[i], tops[i + 1], seed + i * 3 + 1))
    // The spur: the broken edge between lit and shaded, down from the summit and a little to the right.
    const spurFoot = { x: top.x + (foot.x - top.x) * 0.3, y: foot.y + 26 }
    const spur = slope(top, spurFoot, seed + i * 5 + 2)
    shades.push(`M ${join([top, ...right, foot, spurFoot, ...spur.reverse()])} Z`)
  })
  const first = tops[0]
  const start = { x: -40, y: Math.min(height, first.y + (height - first.y) * 0.8) }
  return {
    outline: `M -40 ${height} L ${join([start, ...slope(start, first, seed + 50), ...line])} L ${width + 40} ${height} Z`,
    shade: shades.join(' '),
  }
}

interface Pines {
  width: number
  height: number
  tallest: number
  /** How far up from the bottom they stand; it's solid under them. */
  ground: number
  seed: number
}

/** A row of pines: tiered, uneven, and close enough that their feet are one mass, on ground that rolls a little. */
export function pinesPath({ width, height, tallest, ground, seed }: Pines): string {
  if (width <= 0) return ''
  const groundAt = (x: number) => height - ground + Math.sin(x / 58 + seed) * 6 + Math.sin(x / 23 + seed * 2) * 2
  const trees: string[] = []
  for (let x = -8, i = 0; x < width + 12; i++) {
    const tall = tallest * (0.74 + 0.52 * chance(i, seed))
    const half = tall * 0.21
    const top = groundAt(x) - tall
    // Three tiers a side, each stepping back in before the next spreads wider.
    const side = (sign: 1 | -1) =>
      [0.4, 0.7, 1].flatMap((t) => [
        { x: x + sign * half * t, y: top + tall * t },
        { x: x + sign * half * t * 0.5, y: top + tall * t - 0.5 },
      ])
    trees.push(`M ${join([{ x, y: top }, ...side(1).slice(0, 5), ...side(-1).slice(0, 5).reverse()])} Z`)
    x += half * (1.2 + chance(i + 40, seed) * 0.6)
  }
  const floor = Array.from({ length: Math.ceil(width / 8) + 3 }, (_, i) => ({ x: i * 8 - 8, y: groundAt(i * 8 - 8) - tallest * 0.16 }))
  // Clockwise, as each tree is: drawn against them, it would cut them out of itself.
  return `${trees.join(' ')} M ${join(floor)} L ${width + 16} ${height} L -8 ${height} Z`
}
