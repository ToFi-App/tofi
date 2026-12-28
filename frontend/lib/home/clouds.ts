/** A puff's size against the bank's, smallest to largest. */
const SMALLEST = 0.4
/** How far along a puff the next one starts: well inside it, so they heap up rather than stand in a row. */
const OVERLAP = 0.85
/** How far a heap rises over the gaps between heaps, against the largest puff. */
const HEAP = 1.1
/** How many of the largest puffs a heap and the gap after it take. */
const HEAP_WIDTH = 5.2

interface CloudBank {
  width: number
  /** About where the gaps between its heaps are; the heaps rise over it. */
  y: number
  /** The largest puff's radius. */
  size: number
  /** Bottom of the drawing, which the bank fills down to. */
  floorY: number
  seed: number
}

/** A repeatable 0 to 1 for the i-th puff. */
function chance(i: number, seed: number): number {
  const value = Math.sin((i + 1) * 91.7 + seed * 37.3) * 43758.5453
  return value - Math.floor(value)
}

/**
 * A bank of cloud as one outline: puffs of uneven size gathered into heaps with low gaps between them, solid down to
 * the floor. The biggest puffs are in the heaps, as in a real one.
 */
export function cloudPath({ width, y, size, floorY, seed }: CloudBank): string {
  if (width <= 0) return ''
  const parts: string[] = []
  for (let x = -size, i = 0; x < width + size; i++) {
    const along = (x / (size * HEAP_WIDTH)) * Math.PI * 2 + seed
    const heap = Math.max(0, Math.sin(along) * 0.7 + Math.sin(along * 0.47 + seed * 2) * 0.3)
    const r = size * (SMALLEST + (1 - SMALLEST) * (0.45 * chance(i, seed) + 0.55 * heap))
    const middle = y - heap * size * HEAP
    // Two half circles, clockwise as the base is: drawn against each other, they'd cut holes in it.
    parts.push(`M ${(x - r).toFixed(1)} ${middle.toFixed(1)} a ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${(2 * r).toFixed(1)} 0 V ${floorY} H ${(x - r).toFixed(1)} Z`)
    x += r * OVERLAP
  }
  return `${parts.join(' ')} M 0 ${y.toFixed(1)} H ${width} V ${floorY} H 0 Z`
}
