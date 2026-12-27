/** What a connection on ToFi's key is for. Plaid bills the two separately. */
export type ConnectionKind = 'bank' | 'brokerage'

/** Connections a trial can ever make. Unlinking one doesn't give it back. */
export const TRIAL_LIMITS: Record<ConnectionKind, number> = { bank: 3, brokerage: 1 }

/** Live connections a paid user can hold. A guard against abuse, never shown as a feature. */
export const PAID_CONNECTION_CAP = 20

/** How long connections on ToFi's key are kept after a plan ends, in case it is renewed. */
export const REMOVAL_GRACE_MS = 3 * 24 * 60 * 60 * 1000
