export interface Point {
  x: number
  y: number
}

/** The point at `degrees` round a circle, clockwise from three o'clock. */
export function pointOnCircle(cx: number, cy: number, radius: number, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180
  return { x: cx + radius * Math.cos(radians), y: cy + radius * Math.sin(radians) }
}

/**
 * An SVG arc clockwise from `start` to `end` degrees. A whole turn is drawn as two halves, since one arc
 * can't end where it began; an empty one is no path at all.
 */
export function arcPath(cx: number, cy: number, radius: number, start: number, end: number): string {
  const sweep = Math.min(360, end - start)
  if (sweep <= 0) return ''
  const from = pointOnCircle(cx, cy, radius, start)
  if (sweep === 360) {
    const half = pointOnCircle(cx, cy, radius, start + 180)
    return `M ${from.x} ${from.y} A ${radius} ${radius} 0 1 1 ${half.x} ${half.y} A ${radius} ${radius} 0 1 1 ${from.x} ${from.y}`
  }
  const to = pointOnCircle(cx, cy, radius, start + sweep)
  return `M ${from.x} ${from.y} A ${radius} ${radius} 0 ${sweep > 180 ? 1 : 0} 1 ${to.x} ${to.y}`
}
