import { formatMaskableAmount } from '@/lib/format/money'
import type { FeedItem } from './resolveFeed'
import { hasReimbursementSurplus } from './totals'

/**
 * The pill a reimbursement leg wears under its amount.
 *
 * Reimbursement legs are the one linked kind with no transfer badge to explain them —
 * applyTransfers stamps transferKind only on the other kinds — and they're also the one kind
 * whose row amount doesn't match what the totals count. The pill closes both gaps: on the
 * expense it names the gap between the charge and the net, and on the income it names the
 * expense that income paid back.
 *
 * Null for everything else, which the transfer badge already covers. `isMasked` is the hide
 * toggle: the pill's figures hide along with the row's own.
 */
export function linkPillLabel(item: FeedItem, isMasked = false): string | null {
  // Just what came back. The net is a subtraction away from two numbers already on the row, and
  // spelling it out here made the pill long enough to crowd the merchant name.
  if (item.reimbursedAmount != null) return `Reimbursed: ${formatMaskableAmount(item.reimbursedAmount, isMasked)}`
  if (item.isReimbursementIncome) {
    // Split across several expenses: no one merchant names it, so the pill says how far it was
    // split — or, when some of it is still income, how much of it went to paying things back.
    if (item.links.length > 1) {
      const paid = item.links.reduce((sum, l) => sum + l.amount, 0)
      return hasReimbursementSurplus(item) ? `${formatMaskableAmount(paid, isMasked)} reimbursed` : `Split across ${item.links.length}`
    }
    // One expense: its link is the whole story. It still may not name anything, if the expense
    // is outside the feed.
    const link = item.links[0]
    const merchant = link?.merchantName
    // Only part of a surplus income went to the expense. Saying how much is what tells the user the
    // rest of the row's amount still counts as income. No merchant: the amount already makes the
    // pill long enough to squeeze the row's title, and the title names the expense's category.
    if (link && hasReimbursementSurplus(item)) return `${formatMaskableAmount(link.amount, isMasked)} reimbursed`
    return merchant ? `Reimbursed: ${merchant}` : 'Reimbursed'
  }
  return null
}
