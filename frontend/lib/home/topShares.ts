export interface Share {
  id: string
  name: string
  color: string
  amount: number
}

/** The id of the row the rest are added up in. */
export const REST = 'rest'

/** The biggest categories, and the rest added up as "3 more" once there are more than fit. */
export function topShares(shares: Share[], limit: number, restColor: string): Share[] {
  const ranked = shares.filter((s) => s.amount > 0).sort((a, b) => b.amount - a.amount)
  if (ranked.length <= limit) return ranked
  const shown = ranked.slice(0, limit - 1)
  const rest = ranked.slice(limit - 1).reduce((sum, s) => sum + s.amount, 0)
  return [...shown, { id: REST, name: `${ranked.length - shown.length} more`, color: restColor, amount: rest }]
}
