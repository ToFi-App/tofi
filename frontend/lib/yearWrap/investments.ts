import type { DailyClose, Holding, Split } from '@/types/domain'

export interface WrapInvestment {
  symbol: string
  name: string
  /** Price change over the year, 0.48 is +48%. */
  change: number
  /** What the shares held now gained over that stretch, at today's quantity. */
  gain: number
}

/** A position this small isn't anyone's "best investment", whatever its percentage. */
const MIN_VALUE = 50

/**
 * Each held security's price change over the year — first close of the year to the latest — best
 * first. Prices come from the daily closes the Investments view already fetches; closes are raw, so
 * a split during the year is undone on the earlier price before comparing, or a 10-for-1 split
 * would read as a 90% loss.
 *
 * Measured on the price, not the account: it says how the thing you own did, not how well you timed
 * buying it. The gain is the price change on the shares held today, a simple "what it did for you".
 */
export function bestInvestments(input: {
  holdings: { symbol: string; holding: Holding }[]
  closesBySymbol: Map<string, DailyClose[]>
  splits: Split[]
  year: number
}): WrapInvestment[] {
  const { holdings, closesBySymbol, splits, year } = input
  const yearStart = `${year}-01-01`
  const yearEnd = `${year}-12-31`

  const bySymbol = new Map<string, { name: string; quantity: number; value: number }>()
  for (const { symbol, holding } of holdings) {
    if (holding.type === 'cash') continue
    const entry = bySymbol.get(symbol) ?? { name: holding.name ?? symbol, quantity: 0, value: 0 }
    entry.quantity += holding.quantity ?? 0
    entry.value += holding.institutionValue ?? 0
    bySymbol.set(symbol, entry)
  }

  const results: WrapInvestment[] = []
  for (const [symbol, { name, quantity, value }] of bySymbol) {
    if (value < MIN_VALUE || quantity <= 0) continue
    const closes = (closesBySymbol.get(symbol) ?? []).filter((c) => c.date >= yearStart && c.date <= yearEnd)
    if (closes.length < 2) continue
    const first = closes[0]
    const last = closes[closes.length - 1]
    let startPrice = first.close
    for (const split of splits) {
      if (split.symbol === symbol && split.exDate > first.date && split.exDate <= last.date && split.newRate > 0) {
        startPrice *= split.oldRate / split.newRate
      }
    }
    if (startPrice <= 0) continue
    results.push({ symbol, name, change: last.close / startPrice - 1, gain: Math.round(quantity * (last.close - startPrice) * 100) / 100 })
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
