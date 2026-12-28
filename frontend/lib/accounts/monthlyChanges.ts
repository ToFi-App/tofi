export interface MonthlyChange {
  /** YYYY-MM */
  month: string
  change: number
}

/**
 * How much net worth moved in each of the last `count` months, the running one included. Measured from where
 * each month opened, so the first month of the history counts only from its first day.
 */
export function monthlyChanges(days: { start: string; netWorth: number; change: number }[], count = 6): MonthlyChange[] {
  const months: { month: string; opened: number; closed: number }[] = []
  for (const { start, netWorth, change } of days) {
    const month = start.slice(0, 7)
    const last = months.at(-1)
    if (last?.month === month) last.closed = netWorth
    else months.push({ month, opened: netWorth - change, closed: netWorth })
  }
  return months.slice(-count).map(({ month, opened, closed }) => ({ month, change: Math.round((closed - opened) * 100) / 100 }))
}
