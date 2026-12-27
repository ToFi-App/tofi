import { createTRPCReact } from '@trpc/react-query'
import { createTRPCProxyClient } from '@trpc/client'
import type { AppRouter } from '@/types/backend'
import { networkLink } from '@/lib/api/networkLink'
import { newRowsLink } from '@/lib/api/newRowsLink'
import { demo } from '@/lib/demo'
import { getAccessToken } from '@/lib/supabase/auth'

export const api = createTRPCReact<AppRouter>()

// Every request carries the Supabase bearer token, and the Plaid setup flow sends the
// user's Plaid secret in the body — a plaintext API URL must never reach a release
// build. EXPO_PUBLIC_API_URL comes from EAS's remote environment at build time, so a
// bad value would otherwise ship without anything in this repo catching it.
function resolveApiUrl(): string {
  const url = process.env.EXPO_PUBLIC_API_URL
  if (!url) throw new Error('EXPO_PUBLIC_API_URL is not set')
  if (!__DEV__ && !url.startsWith('https://')) {
    throw new Error('EXPO_PUBLIC_API_URL must be https:// in release builds')
  }
  return url
}

function authedLinks() {
  if (demo) return [newRowsLink(), demo.link]
  return [
    newRowsLink(),
    networkLink({
      url: `${resolveApiUrl()}/trpc`,
      headers: async () => {
        const token = await getAccessToken()
        return token ? { Authorization: `Bearer ${token}` } : {}
      },
    }),
  ]
}

export function createApiClient() {
  return api.createClient({ links: authedLinks() })
}

/**
 * Imperative client for code that runs outside the React tree — the background alert task has
 * no provider to hang the react-query client on. Same links, so same URL, auth header and batching.
 */
export function createHeadlessApiClient() {
  return createTRPCProxyClient<AppRouter>({ links: authedLinks() })
}
