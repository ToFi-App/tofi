import { holdingRangeChange, poolRangeChanges, type RangeChange } from '@/lib/investments/portfolio'
import type { DailyClose, Holding, InvestmentActivity, Split } from '@/types/domain'

export interface WrapInvestment {
  symbol: string
  name: string
  /** Return on the money it had to work with this year, 0.48 is +48%. */
  change: number
  /** What it made this year: today's value, less its value in January and what was put in since. */
  gain: number
}

/** One investment account's holdings today and what its history was rebuilt from. */
export interface WrapInvestmentAccount {
  holdings: Holding[]
  activity: InvestmentActivity[]
  closes: Record<string, DailyClose[]>
  splits: Split[]
}

/** A position that had this little to work with isn't anyone's "best investment", whatever its percentage. */
const MIN_BASE = 50

/**
 * The year's best performers among what's held now, measured on the user's own money the way the
 * Investments screen measures a position over a window (holdingRangeChange): today's value, less what
 * the shares held in January were worth then, less what was paid for shares bought since. So shares
 * bought in October are credited with what they did after October, not with the stock's whole year.
 *
 * Each account's holdings are read against that account's own trades and then pooled by ticker, as
 * the Investments screen's rows are. An account with no activity is left out: its trades can't be
 * undone, and the cost-basis fallback holdingRangeChange uses there is a gain since purchase, not
 * this year's.
 */
export function bestInvestments(input: { accounts: WrapInvestmentAccount[]; year: number; today: string }): WrapInvestment[] {
  const { accounts, year, today } = input
  // The last close on or before Jan 1 is the previous year's final close, so the first trading day counts.
  const start = `${year}-01-01`

  const byTicker = new Map<string, { name: string; changes: Array<RangeChange | null> }>()
  for (const { holdings, activity, closes, splits } of accounts) {
    if (activity.length === 0) continue
    for (const holding of holdings) {
      if (holding.type === 'cash' || !holding.ticker) continue
      const entry = byTicker.get(holding.ticker) ?? { name: holding.name ?? holding.ticker, changes: [] }
      entry.changes.push(holdingRangeChange({ holding, activity, closes, splits, start, today }))
      byTicker.set(holding.ticker, entry)
    }
  }

  const results: WrapInvestment[] = []
  for (const [symbol, { name, changes }] of byTicker) {
    const pooled = poolRangeChanges(changes)
    if (!pooled || pooled.pct == null || pooled.base < MIN_BASE) continue
    results.push({ symbol, name, change: pooled.pct, gain: pooled.gain })
  }
  return results.sort((a, b) => b.change - a.change)
}

/**
 * Net worth at the start of the year against now, from the same week-by-week series the Net Worth
 * tab draws. Null when the series doesn't reach back into the year.
 */
export function netWorthChange(
  points: { start: string; netWorth: number }[],
  year: number,
): { start: number; end: number; change: number; share: number | null; series: number[] } | null {
  const yearStart = `${year}-01-01`
  const inYear = points.filter((p) => p.start.slice(0, 4) === String(year))
  if (inYear.length < 2) return null
  // The bucket holding Jan 1 is the year's starting point: the last one that began on or before it.
  const before = points.filter((p) => p.start <= yearStart)
  const startPoint = before.length ? before[before.length - 1] : inYear[0]
  const end = inYear[inYear.length - 1].netWorth
  const change = end - startPoint.netWorth
  return {
    start: startPoint.netWorth,
    end,
    change: Math.round(change * 100) / 100,
    share: startPoint.netWorth > 0 ? change / startPoint.netWorth : null,
    series: [startPoint.netWorth, ...inYear.filter((p) => p !== startPoint).map((p) => p.netWorth)],
  }
}
