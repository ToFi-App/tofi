import * as Notifications from 'expo-notifications'
import { openStore } from '@/lib/storage/openStore'
import { monthKey, resolveBudgetsForMonth } from '@/lib/budgets/budgetMath'
import { findCrossedAlerts } from '@/lib/budgets/alertCheck'
import { categoryIconEmoji } from '@/lib/categories/icons'
import { ensureNotificationPermission } from '@/lib/notifications/permission'
import { getBudgetAlertsEnabled } from '@/lib/notifications/preference'
import { filterByMonth } from '@/lib/transactions/filterByMonth'
import { aggregateMonth } from '@/lib/transactions/aggregateMonth'
import { formatAmount } from '@/lib/format/money'
import type { Budget, Category } from '@/types/domain'
import type { FeedItem } from '@/lib/transactions/resolveFeed'

const firedStore = openStore('ledge-budget-alerts')
// Not a fired mark: records the month the store was last pruned, so the sweep below runs once
// per month instead of on every pass. Excluded from the sweep by name.
const LAST_PRUNE_KEY = 'lastPrunedMonth'

/**
 * Fired marks are keyed by month and only ever read for the current one, so every key from a
 * past month is dead weight — without this the store grows by one key per (budget, threshold)
 * every month for the life of the install.
 */
function pruneStaleFiredMarks(currentMonthKey: string): void {
  if (firedStore.getString(LAST_PRUNE_KEY) === currentMonthKey) return
  for (const key of firedStore.getAllKeys()) {
    if (key === LAST_PRUNE_KEY) continue
    if (!key.includes(`:${currentMonthKey}:`)) firedStore.delete(key)
  }
  firedStore.set(LAST_PRUNE_KEY, currentMonthKey)
}

/**
 * Compute this month's crossed budget alert lines from a resolved feed and deliver a local
 * notification for each, once per (budget, month, threshold) — the MMKV mark is shared between
 * the foreground watcher and the background task, so whichever sees a crossing first delivers
 * it and the other stays quiet.
 *
 * `canPrompt` is passed through to ensureNotificationPermission — the foreground watcher may ask,
 * a background wake may not. This is no longer the only place the prompt can come from: arming an
 * alert line on a budget asks at save time, so by the time a crossing lands permission is usually
 * already settled. Without it the alerts stay unmarked, so they're delivered the next time we run
 * with permission granted.
 */
export async function deliverBudgetAlerts(input: {
  feed: FeedItem[]
  budgets: Budget[]
  categories: Category[]
  canPrompt: boolean
}): Promise<number> {
  // Checked before any work: switching alerts off should cost nothing per pass. The fired marks
  // stay unwritten while off, so turning alerts back on announces whatever is still crossed —
  // current facts about this month's budgets rather than a replay of moments that have passed.
  if (!getBudgetAlertsEnabled()) return 0

  const today = new Date()
  const month = { year: today.getFullYear(), month: today.getMonth() + 1 }
  const resolved = resolveBudgetsForMonth(input.budgets, month)
  if (resolved.size === 0) return 0

  const currentMonthKey = monthKey(month)
  pruneStaleFiredMarks(currentMonthKey)

  const { spendByCategory } = aggregateMonth(filterByMonth(input.feed, month))
  const alerts = findCrossedAlerts(resolved, spendByCategory, currentMonthKey, (key) => firedStore.getBoolean(key) ?? false)
  if (alerts.length === 0) return 0

  if (!(await ensureNotificationPermission({ canPrompt: input.canPrompt }))) return 0

  const categoryById = new Map(input.categories.map((c) => [c.id, c]))
  let delivered = 0
  for (const alert of alerts) {
    // Re-check at delivery time: a concurrent invocation (foreground effect re-fired while this
    // one awaited the permission call) may have delivered this key after we computed the list.
    // No await sits between this check and the set below, so the pair is atomic in JS.
    if (firedStore.getBoolean(alert.key)) continue
    // Mark before sending: a duplicate alert is worse than a lost one.
    firedStore.set(alert.key, true)
    const category = categoryById.get(alert.categoryId)
    const name = category?.name ?? 'A category'
    const emoji = categoryIconEmoji(category?.icon)
    const over = alert.spent > alert.amount
    // Title is the app name (the bold first line); the alert itself lives in the body, which
    // iOS wraps freely. The category emoji leads the body so the glanceable part comes first.
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'ToFi',
        body: over
          ? `${emoji} ${name} is over budget — ${formatAmount(alert.spent)} spent of your ${formatAmount(alert.amount)} budget.`
          : `${emoji} ${name} passed your alert line — ${formatAmount(alert.spent)} spent, past your ${formatAmount(alert.thresholdDollars)} alert on a ${formatAmount(alert.amount)} budget.`,
      },
      trigger: null,
    })
    // Counted after the send, not with the mark: the mark is a promise not to send this again,
    // the count is a report of what went out.
    delivered += 1
  }
  return delivered
}
