import { z } from 'zod'

/** What a subscription gives, as RevenueCat reports it. Connection counts are ToFi's own. */
export interface Plan {
  period: 'trial' | 'paid'
  expiresAt: Date
  willRenew: boolean
}

/** The entitlement set up in RevenueCat, which every ToFi product unlocks. */
const ENTITLEMENT = 'plan'

const TIMEOUT_MS = 10_000

const date = z.string().transform((value) => new Date(value))

const customerSchema = z.object({
  subscriber: z.object({
    entitlements: z.record(
      z.object({
        expires_date: date.nullable(),
        grace_period_expires_date: date.nullish(),
        product_identifier: z.string(),
      }),
    ),
    subscriptions: z.record(
      z.object({
        period_type: z.string(),
        unsubscribe_detected_at: date.nullish(),
        refunded_at: date.nullish(),
      }),
    ),
  }),
})

/**
 * The user's plan according to RevenueCat, running or ended; null if they never had one. Throws when
 * RevenueCat can't say, so an outage is never mistaken for a plan that ended.
 *
 * Sandbox purchases count too: App Review and TestFlight buy with them, against this same backend.
 */
export async function fetchPlan(userId: string): Promise<Plan | null> {
  const key = process.env.REVENUECAT_SECRET_KEY?.trim()
  if (!key) throw new Error('REVENUECAT_SECRET_KEY is not set')

  const response = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`RevenueCat answered ${response.status}`)

  const { subscriber } = customerSchema.parse(await response.json())
  const entitlement = subscriber.entitlements[ENTITLEMENT]
  if (!entitlement) return null
  const subscription = subscriber.subscriptions[entitlement.product_identifier]

  const ends = [entitlement.expires_date, entitlement.grace_period_expires_date].flatMap((end) => (end ? [end.getTime()] : []))
  // No end date is a lifetime grant made by hand in RevenueCat.
  const expiresAt = ends.length > 0 ? Math.max(...ends) : Date.parse('9999-12-31')
  const refundedAt = subscription?.refunded_at?.getTime()

  return {
    period: subscription?.period_type.toLowerCase() === 'trial' ? 'trial' : 'paid',
    expiresAt: new Date(refundedAt === undefined ? expiresAt : Math.min(expiresAt, refundedAt)),
    willRenew: refundedAt === undefined && !subscription?.unsubscribe_detected_at,
  }
}
