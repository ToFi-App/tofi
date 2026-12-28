/** A puff's size against the bank's, smallest to largest. */
const SMALLEST = 0.62
/** How far along a puff the next one starts, so they run into each other. */
const OVERLAP = 1.15

interface CloudBank {
  width: number
  /** About where its tops are. */
  y: number
  /** The largest puff's radius. */
  size: number
  /** Bottom of the drawing, which the bank fills down to. */
  floorY: number
  seed: number
}

/** A bank of cloud as one outline: a row of round tops running into each other, solid down to the floor. */
export function cloudPath({ width, y, size, floorY, seed }: CloudBank): string {
  if (width <= 0) return ''
  const parts: string[] = []
  for (let x = -size, i = 0; x < width + size; i++) {
    const r = size * (SMALLEST + (1 - SMALLEST) * Math.abs(Math.sin(i * 1.7 + seed)))
    const top = y - r * 0.65
    parts.push(`M ${x.toFixed(1)} ${top.toFixed(1)} a ${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 0.01 0 Z`)
    x += r * OVERLAP
  }
  const base = (y + size * 0.4).toFixed(1)
  return `${parts.join(' ')} M 0 ${base} L ${width} ${base} L ${width} ${floorY} L 0 ${floorY} Z`
}
