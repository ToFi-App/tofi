import { createTRPCProxyClient } from '@trpc/client'
import { expect, it } from 'vitest'
import type { AppRouter } from '@/types/backend'
import { networkLink } from './networkLink'

/** A server that never answers calls to a bank, and answers everything else with an empty list. */
function setup() {
  const requests: string[] = []
  const fakeFetch = async (input: RequestInfo | URL) => {
    const path = new URL(String(input)).pathname.replace('/trpc/', '')
    requests.push(path)
    if (/accounts\.list(,|$)|investments|transactions\.sync/.test(path)) return new Promise<Response>(() => {})
    return Response.json(path.split(',').map(() => ({ result: { data: [] } })))
  }
  const client = createTRPCProxyClient<AppRouter>({
    links: [networkLink({ url: 'http://api.test/trpc', fetch: fakeFetch as typeof fetch })],
  })
  return { client, requests }
}

it('answers quick reads while the banks are still thinking', async () => {
  const { client, requests } = setup()
  void client.accounts.list.query()
  void client.transactions.sync.mutate({ cursors: {} })
  void client.investments.latestPrices.query({ symbols: ['VTI'] })
  void client.investments.latestPrices.query({ symbols: ['BND'] })

  await expect(Promise.all([client.categories.list.query(), client.budgets.list.query()])).resolves.toEqual([[], []])
  expect(requests.sort()).toEqual([
    'accounts.list',
    'categories.list,budgets.list',
    'investments.latestPrices,investments.latestPrices',
    'transactions.sync',
  ])
})

it('reads the list of institutions, which is in the database, with the quick ones', async () => {
  const { client, requests } = setup()
  await Promise.all([client.accounts.listInstitutions.query(), client.categories.list.query()])
  expect(requests).toEqual(['accounts.listInstitutions,categories.list'])
})

it('sends nothing when there is no usable token, and fails like a lost connection', async () => {
  let requests = 0
  const client = createTRPCProxyClient<AppRouter>({
    links: [
      networkLink({
        url: 'http://api.test/trpc',
        headers: async () => {
          throw new Error("Can't connect.")
        },
        fetch: (async () => ((requests += 1), Response.json([]))) as typeof fetch,
      }),
    ],
  })
  const results = await Promise.allSettled([client.categories.list.query(), client.accounts.list.query()])
  for (const result of results) {
    // No `data` means no answer from the server, so the outbox keeps waiting (outboxStore).
    expect(result).toMatchObject({ status: 'rejected', reason: { message: "Can't connect.", data: undefined } })
  }
  expect(requests).toBe(0)
})
