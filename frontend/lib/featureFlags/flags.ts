/**
 * Hosted bank connections with a trial and a monthly plan, and the handling of slow or partial
 * brokerage data that goes with them. The backend checks the same flag for what it must refuse.
 */
export const SUBSCRIPTION_MODEL_FLAG = 'subscription-model'

/** Lets someone new add their own Plaid keys while subscription-model is on. Existing keys never need it. */
export const OWN_PLAID_KEYS_FLAG = 'own-plaid-keys'

/** The redesigned Home, Calendar, Net Worth and Settings tabs. App only; off, all four are as they were. */
export const NEW_TABS_FLAG = 'new-tabs'

/** Snow over the app and on the redesigned tabs' hills, through the winter months (useWinterUi). */
export const WINTER_UI_FLAG = 'winter-ui'
