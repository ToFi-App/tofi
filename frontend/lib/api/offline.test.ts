import { createTRPCProxyClient } from '@trpc/client'
import { expect, it } from 'vitest'
import type { AppRouter } from '@/types/backend'
import { networkLink } from './networkLink'
import { isOffline, OfflineError } from './offline'

/** The error the app really gets when a request goes wrong in this way. */
async function failure(answer: () => Promise<Response>, headers?: () => Promise<Record<string, string>>) {
  const client = createTRPCProxyClient<AppRouter>({
    links: [networkLink({ url: 'http://api.test/trpc', headers, fetch: answer as typeof fetch })],
  })
  // One of each kind of link: with others in a batch, and by itself.
  const results = await Promise.allSettled([client.categories.list.query(), client.accounts.list.query()])
  return results.map((r) => (r as PromiseRejectedResult).reason)
}

it('recognizes having no connection', async () => {
  const errors = await failure(async () => {
    throw new TypeError('Network request failed')
  })
  expect(errors.map(isOffline)).toEqual([true, true])
})

it('recognizes a sign-in that could not be refreshed', async () => {
  const errors = await failure(async () => Response.json([]), async () => {
    throw new OfflineError()
  })
  expect(errors.map(isOffline)).toEqual([true, true])
})

it('does not blame the connection when the server is what failed', async () => {
  const refused = { error: { message: 'Broken', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500 } } }
  expect((await failure(async () => Response.json(refused, { status: 500 }))).map(isOffline)).toEqual([false, false])
  expect((await failure(async () => new Response('<html>Bad gateway</html>', { status: 502 }))).map(isOffline)).toEqual([false, false])
  expect(isOffline(null)).toBe(false)
})
