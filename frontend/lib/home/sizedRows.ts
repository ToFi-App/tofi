import { packRows } from './categoryTiles'

/** The percent of the month a category has to hold to take a whole row, and to take two columns. */
const FULL_PERCENT = 50
const DOUBLE_PERCENT = 15
/** How many can take two, so the grid keeps small ones to set them against. */
const MAX_DOUBLE = 2

/** How many of the grid's three columns a block takes. */
export type BlockColumns = 1 | 2 | 3

export type Sized<T> = T & { columns: BlockColumns }

/**
 * Expenses' categories in rows of three columns, in three widths by their share of the month: half of it or more takes
 * a row, first; a real share takes two columns; the rest take one, in the order given. Judged by the percent as it's
 * printed (shareLabel), so two blocks that say the same are never different widths for a rounding.
 */
export function sizedRows<T extends { id: string; spent: number }>(tiles: T[], total: number): Sized<T>[][] {
  const percentOf = (tile: T) => (total > 0 ? Math.round((tile.spent / total) * 100) : 0)
  const isFull = (tile: T) => percentOf(tile) >= FULL_PERCENT
  const rest = tiles.filter((tile) => !isFull(tile))
  const doubles = new Set(
    rest
      .filter((tile) => percentOf(tile) >= DOUBLE_PERCENT)
      .sort((a, b) => b.spent - a.spent)
      .slice(0, MAX_DOUBLE)
      .map((tile) => tile.id),
  )
  return [
    ...tiles.filter(isFull).map((tile) => [{ ...tile, columns: 3 as const }]),
    ...packRows(rest.map((tile) => ({ ...tile, wide: doubles.has(tile.id) }))).map((row) =>
      row.map((tile) => ({ ...tile, columns: tile.wide ? (2 as const) : (1 as const) })),
    ),
  ]
}
