import { demo } from '@/lib/demo'
import { openStore } from '@/lib/storage/openStore'

// Device-local display preferences only — never financial data, which is fetched live and
// never persisted server-side (architecture.md). Separate from the transaction-cache
// instance because these outlive any one signed-in user: a preference is about this
// device, not about whose data is loaded.
export const preferences = openStore('ledge-preferences')

export const AMOUNTS_MASKED_KEY = 'amountsMasked'
/** How Home draws spending against last month: 'gap' (ahead/behind) or 'total' (running totals). */
export const SPENDING_CHART_VIEW_KEY = 'spendingChartView'
/** Set once the user has opened the Calendar "+" menu, which clears its new-feature dot for good. */
export const GROUPS_MENU_SEEN_KEY = 'groupsMenuSeen'
// Demo mode starts from empty preferences, and the dot would be in every picture of the Calendar.
if (demo) preferences.set(GROUPS_MENU_SEEN_KEY, true)
/** The id of the last What's New release the user closed (lib/whatsNew). */
export const WHATS_NEW_SEEN_KEY = 'whatsNewSeenId'
/** Whether ToFi asks for Face ID (or the passcode) on launch and on return (lib/appLock). */
export const APP_LOCK_ENABLED_KEY = 'appLockEnabled'
/** What the lock was last called on this device ('Face ID' | 'Touch ID' | 'Passcode'), so Settings names it right at once. */
export const APP_LOCK_LABEL_KEY = 'appLockLabel'
/** How the Calendar shades its days: 'category' (a blend of the day's categories) or 'net' (red or green by the day's net). */
export const CALENDAR_SHADE_KEY = 'calendarShade'
/** When the plan ended whose notice on Net Worth was closed (usePlanEndedDismissed). */
export const PLAN_ENDED_DISMISSED_KEY = 'planEndedDismissed'
