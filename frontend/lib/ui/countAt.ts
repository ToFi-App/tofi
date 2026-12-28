/** How long a figure takes to run to its new value. */
export const COUNT_MS = 900

/** Where a figure is on its way from one value to another: quick off the mark, then settling. Lands exactly. */
export function countAt(from: number, to: number, elapsed: number): number {
  if (elapsed >= COUNT_MS) return to
  if (elapsed <= 0) return from
  return from + (to - from) * (1 - (1 - elapsed / COUNT_MS) ** 3)
}
