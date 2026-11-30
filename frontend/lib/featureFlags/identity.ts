/**
 * Who the feature-flag service thinks is signed in, kept in step with Supabase auth.
 *
 * Flags are targeted by email in PostHog ("email is one of …"), so the signed-in user's email has
 * to reach it. Sent two ways: as a person property on identify, so the person shows up by email in
 * PostHog's dashboard, and as a flag-evaluation property, so the very first flag fetch after sign-in
 * can match on it without waiting for PostHog to process the identify.
 *
 * Pure apart from the client calls, so the sign-in / sign-out / token-refresh cases are testable
 * without the SDK.
 */
export interface FlagIdentityClient {
  identify(distinctId: string, properties?: Record<string, string>): void
  setPersonPropertiesForFlags(properties: Record<string, string>): void
  reset(): void
}

export interface FlagIdentitySession {
  user: { id: string; email?: string | null }
}

/**
 * Applies an auth change and returns the user id now identified (null when signed out).
 *
 * `identifiedUserId` is what the last call returned: undefined before the first auth event. Only a
 * change of user does anything, so the token refreshes Supabase emits every hour don't re-identify.
 */
export function syncFlagIdentity(
  client: FlagIdentityClient,
  identifiedUserId: string | null | undefined,
  session: FlagIdentitySession | null,
): string | null {
  const userId = session?.user.id ?? null
  if (userId === (identifiedUserId ?? null)) return userId

  if (!session || !userId) {
    // Signed out: forget the person and their cached flags, so the next account on this device
    // starts from nothing rather than inheriting the last one's features.
    client.reset()
    return null
  }

  // Switching straight from one account to another: drop the old person first.
  if (identifiedUserId) client.reset()

  // Lowercased so the list in PostHog only ever needs lowercase emails.
  const email = session.user.email?.trim().toLowerCase()
  const properties: Record<string, string> = email ? { email } : {}
  client.identify(userId, properties)
  if (email) client.setPersonPropertiesForFlags(properties)
  return userId
}
