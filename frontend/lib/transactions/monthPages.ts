import type { YearMonth } from './filterByMonth'

/** Months counted in a row, so the next one is always one more. */
export function monthIndex({ year, month }: YearMonth): number {
  return year * 12 + month - 1
}

export function monthAt(index: number): YearMonth {
  return { year: Math.floor(index / 12), month: (index % 12) + 1 }
}

/** The month on screen, and where in the row of pages it sits. */
export interface MonthPlace {
  index: number
  /** Its page's place in the row, in screens from where the row began. */
  slot: number
  /** The month that was on screen before it. */
  from: number | null
}

/**
 * Where a new month's page goes. One swiped to is already standing beside the last, so it keeps that place and the row
 * stays where the swipe left it. One picked any other way takes the place on screen.
 */
export function placeMonth(place: MonthPlace, index: number, isSwiped: boolean): MonthPlace {
  return { index, slot: isSwiped ? place.slot + index - place.index : place.slot, from: place.index }
}

/** How many steps it takes to have everything beside a month ready (monthsReady, and the day strip between them). */
export const READY_STEPS = 3

/**
 * The months with a page, as the steps after a turn go by. The month just left has one already; the one further the same
 * way comes first, being the likeliest next, and the other side last. Before any turn, that likeliest is the month before.
 */
export function monthsReady({ index, from }: Pick<MonthPlace, 'index' | 'from'>, step: number): number[] {
  const ahead = from != null && index > from ? index + 1 : index - 1
  const behind = 2 * index - ahead
  return [index - 1, index, index + 1].filter(
    (i) => i === index || i === from || (i === ahead && step >= 1) || (i === behind && step >= READY_STEPS),
  )
}
