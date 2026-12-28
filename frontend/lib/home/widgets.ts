import { toDateKey } from '@/lib/dates/dateKey'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import { countsTowardTotals } from '@/lib/transactions/totals'

export interface DaySpend {
  dateKey: string
  /** One letter for the weekday. */
  letter: string
  amount: number
}

/** What was spent on each of the last `count` days, today last, counted the way Home's Out total is. */
export function lastDaysSpend(feed: FeedItem[], today: Date = new Date(), count = 7): DaySpend[] {
  const days = Array.from({ length: count }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (count - 1 - i))
    return { dateKey: toDateKey(date), letter: 'SMTWTFS'[date.getDay()], amount: 0 }
  })
  const byKey = new Map(days.map((day) => [day.dateKey, day]))
  for (const item of feed) {
    const day = byKey.get(item.date)
    if (!day || !countsTowardTotals(item)) continue
    day.amount += Math.max(0, item.netAmount ?? item.amount)
  }
  return days
}

export interface Share {
  id: string
  name: string
  color: string
  amount: number
}

/** The biggest categories, and the rest added up as "Other" once there are more than fit. */
export function topShares(shares: Share[], limit: number, otherColor: string): Share[] {
  const ranked = shares.filter((s) => s.amount > 0).sort((a, b) => b.amount - a.amount)
  if (ranked.length <= limit) return ranked
  const shown = ranked.slice(0, limit - 1)
  const rest = ranked.slice(limit - 1).reduce((sum, s) => sum + s.amount, 0)
  return [...shown, { id: 'other', name: 'Other', color: otherColor, amount: rest }]
}

/** Where a savings rate sits on its gauge: 0 at −100% or worse, 1 at everything kept. */
export function gaugePosition(rate: number): number {
  return (Math.min(1, Math.max(-1, rate)) + 1) / 2
}

/**
 * How far round a ring each amount goes, in degrees. True to its share, except that none is drawn smaller than
 * `smallest`; what that adds comes off the others in proportion to what they have to spare.
 */
export function ringSweeps(amounts: number[], smallest: number): number[] {
  const total = amounts.reduce((sum, a) => sum + a, 0)
  if (total <= 0) return amounts.map(() => 0)
  const floor = Math.min(smallest, 360 / amounts.length)
  const wanted = amounts.map((a) => Math.max(floor, (a / total) * 360))
  const over = wanted.reduce((sum, w) => sum + w, 0) - 360
  const spare = wanted.reduce((sum, w) => sum + (w - floor), 0)
  return wanted.map((w) => (spare > 0 ? w - (over * (w - floor)) / spare : w))
}
