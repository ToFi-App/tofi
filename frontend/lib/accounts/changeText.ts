import { formatGainPct } from '@/lib/accounts/holdings'
import { formatAmount } from '@/lib/format/money'

/** A change as its label writes it: "$120.00 (4.1%)". Hidden, only the percentage: direction without magnitude. */
export function changeText(change: { amount: number; pct: number | null }, isMasked: boolean): string {
  if (isMasked) return formatGainPct(change.pct)
  return `${formatAmount(Math.abs(change.amount))}${change.pct != null ? ` (${formatGainPct(change.pct)})` : ''}`
}
