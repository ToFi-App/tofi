import { z } from 'zod'

/** What a subscription gives. Connection counts are ToFi's own. */
export interface Plan {
  period: 'trial' | 'paid'
  expiresAt: Date
  willRenew: boolean
}

/** A plan as RevenueCat reports it, which leaves out what only ToFi's saved copy still knows. */
export interface ReportedPlan {
  /** Null once it has ended or a payment failed: RevenueCat no longer says whether that was the trial. */
  period: Plan['period'] | null
  /** Null for a plan cut short, as by a refund: RevenueCat says it is over but not since when. */
  expiresAt: Date | null
  willRenew: boolean
}

/** The entitlement set up in RevenueCat, which every ToFi product unlocks. */
const ENTITLEMENT = 'plan'

const API = 'https://api.revenuecat.com/v2'
const TIMEOUT_MS = 10_000

/**
 * How long a plan past its end date counts as running when RevenueCat still gives access, as while
 * Apple retries a payment. RevenueCat doesn't say how long that lasts, so ToFi asks again after this.
 */
const PAST_END_ACCESS_MS = 3 * 24 * 60 * 60 * 1000

/** A plan given by hand in RevenueCat, with no end. */
const NEVER = new Date('9999-12-31')

const subscriptionsSchema = z.object({
  items: z.array(
    z.object({
      status: z.string(),
      gives_access: z.boolean(),
      auto_renewal_status: z.string(),
      current_period_ends_at: z.number().nullable(),
      entitlements: z.object({ items: z.array(z.object({ lookup_key: z.string() })) }),
    }),
  ),
})
type Subscription = z.infer<typeof subscriptionsSchema>['items'][number]

function get(path: string): Promise<Response> {
  const key = process.env.REVENUECAT_SECRET_KEY?.trim()
  if (!key) throw new Error('REVENUECAT_SECRET_KEY is not set')
  const projectId = process.env.REVENUECAT_PROJECT_ID?.trim()
  if (!projectId) throw new Error('REVENUECAT_PROJECT_ID is not set')
  return fetch(`${API}/projects/${projectId}${path}`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
}

/** Whichever gives access, then whichever ends last. */
function byRelevance(a: Subscription, b: Subscription): number {
  const end = (s: Subscription) => s.current_period_ends_at ?? Infinity
  if (a.gives_access !== b.gives_access) return a.gives_access ? -1 : 1
  return end(a) === end(b) ? 0 : end(b) - end(a)
}

function endOf({ gives_access, current_period_ends_at }: Subscription): Date | null {
  const now = Date.now()
  if (gives_access) {
    if (current_period_ends_at === null) return NEVER
    return new Date(current_period_ends_at > now ? current_period_ends_at : now + PAST_END_ACCESS_MS)
  }
  return current_period_ends_at !== null && current_period_ends_at <= now ? new Date(current_period_ends_at) : null
}

/**
 * The user's plan according to RevenueCat, running or ended; null if they never had one. Throws when
 * RevenueCat can't say, so an outage is never mistaken for a plan that ended.
 *
 * Sandbox purchases count too: App Review and TestFlight buy with them, against this same backend.
 */
export async function fetchPlan(userId: string): Promise<ReportedPlan | null> {
  const response = await get(`/customers/${encodeURIComponent(userId)}/subscriptions?limit=100`)
  if (response.status === 404) {
    // Someone who has never opened the plan screen, or a wrong project id, which would end every plan.
    if ((await get('/customers?limit=1')).ok) return null
  }
  if (!response.ok) throw new Error(`RevenueCat answered ${response.status}`)

  const { items } = subscriptionsSchema.parse(await response.json())
  const [subscription] = items
    .filter((item) => item.entitlements.items.some((entitlement) => entitlement.lookup_key === ENTITLEMENT))
    .sort(byRelevance)
  if (!subscription) return null

  const { status, gives_access, auto_renewal_status } = subscription
  return {
    period: status === 'trialing' ? 'trial' : status === 'active' ? 'paid' : null,
    expiresAt: endOf(subscription),
    willRenew: gives_access && !['will_not_renew', 'will_pause'].includes(auto_renewal_status),
  }
}
