/** Hosted Plaid with a trial and a monthly plan. The app checks the same flag (docs/feature-flags.md). */
export const SUBSCRIPTION_MODEL_FLAG = 'subscription-model'

/** Lets someone new add their own Plaid keys while subscription-model is on. Existing keys never need it. */
export const OWN_PLAID_KEYS_FLAG = 'own-plaid-keys'

/** Lets someone choose Plaid's sandbox when they first save their own keys. Everyone else gets production only. */
export const SANDBOX_PLAID_KEYS_FLAG = 'sandbox-plaid-keys'

const TIMEOUT_MS = 2000

/**
 * Whether a PostHog flag is on for this user. Off whenever PostHog can't say: no project key, a
 * timeout, an error, or no such flag. So "off" must always be the safe, existing behaviour.
 *
 * Asked on every call rather than cached, so turning a flag off takes effect at once. Keep it to
 * rare actions, never something every screen loads.
 */
export async function isFeatureEnabled(
  key: string,
  user: { userId: string; email: string | null },
): Promise<boolean> {
  const projectKey = process.env.POSTHOG_KEY?.trim()
  if (!projectKey) return false
  const host = process.env.POSTHOG_HOST?.trim() || 'https://us.i.posthog.com'
  // Lowercased like the app does, so the list in PostHog only ever needs lowercase emails.
  const email = user.email?.trim().toLowerCase()

  try {
    const response = await fetch(`${host}/flags?v=2`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: projectKey,
        distinct_id: user.userId,
        person_properties: email ? { email } : {},
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) return false
    const body = (await response.json()) as { flags?: Record<string, { enabled?: boolean }> }
    return body.flags?.[key]?.enabled === true
  } catch {
    return false
  }
}
