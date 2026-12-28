export interface BlockInput {
  id: string
  amount: number
}

export interface BlockRow<T> {
  blocks: T[]
  height: number
  /** A row of its own, with room for large type. */
  isLarge: boolean
}

/** The share of the month a category has to hold to take a whole row, and how many can. */
const LARGE_SHARE = 0.12
const MAX_LARGE = 3
/** A large block's height: this much, and this much more by its share. */
const LARGE_BASE = 124
const LARGE_BY_SHARE = 90
const SMALL_HEIGHT = 100
const PER_ROW = 3

/** Threes, with the end shared out so no block is left alone while there are others to pair it with: 4 is 2 and 2. */
function inRows<T>(blocks: T[]): T[][] {
  const rows: T[][] = []
  let rest = blocks
  while (rest.length > 0) {
    const take = rest.length === PER_ROW + 1 ? 2 : PER_ROW
    rows.push(rest.slice(0, take))
    rest = rest.slice(take)
  }
  return rows
}

/**
 * Categories as blocks, biggest first and the bigger the more room: the ones holding a real share of the month a row
 * each, taller by how much, then the rest small and side by side. Sized to be compared at a glance, not to scale: a
 * 1% category still has to hold its name. Ones with nothing in them come last, since they can still hold rows that
 * count towards nothing.
 */
export function categoryBlocks<T extends BlockInput>(categories: T[], total: number): BlockRow<T>[] {
  const ranked = [...categories].sort((a, b) => b.amount - a.amount)
  const share = (c: T) => (total > 0 ? c.amount / total : 0)
  const large = ranked.slice(0, MAX_LARGE).filter((c) => share(c) >= LARGE_SHARE)
  const small = ranked.slice(large.length)
  const row = (blocks: T[]): BlockRow<T> => ({ blocks, height: SMALL_HEIGHT, isLarge: false })
  return [
    ...large.map((c) => ({ blocks: [c], height: Math.round(LARGE_BASE + LARGE_BY_SHARE * Math.min(1, share(c))), isLarge: true })),
    ...inRows(small.filter((c) => c.amount > 0)).map(row),
    ...inRows(small.filter((c) => c.amount <= 0)).map(row),
  ]
}

/** A category's share as it's printed; a real sliver says "<1%" rather than 0%. */
export function shareLabel(share: number): string {
  const percent = share * 100
  return percent > 0 && percent < 1 ? '<1%' : `${Math.round(percent)}%`
}
