import { dehydrate, hydrate, QueryClient } from '@tanstack/react-query'
import { expect, it } from 'vitest'
import { hasAnswer, keepAnswers } from './keepAnswers'

const KEY = ['accounts']
const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, cacheTime: Infinity } } })
const offline = async () => {
  throw new Error('offline')
}
/** Saves everything and starts the app again from what was saved. */
function relaunch(client: QueryClient) {
  const clientState = dehydrate(client, { shouldDehydrateQuery: hasAnswer })
  const saved = JSON.parse(JSON.stringify(keepAnswers({ timestamp: 0, buster: '', clientState })))
  const next = newClient()
  hydrate(next, saved.clientState)
  return next
}

it('still has the saved answers on a second offline launch', async () => {
  const online = newClient()
  online.setQueryData(KEY, ['checking'])
  const first = relaunch(online)
  await first.fetchQuery(KEY, offline).catch(() => {})
  expect(first.getQueryState(KEY)?.status).toBe('error')

  const second = relaunch(first)
  expect(second.getQueryData(KEY)).toEqual(['checking'])
  expect(second.getQueryState(KEY)).toMatchObject({ status: 'success', error: null, isInvalidated: true })
})

it('saves nothing for a query that never got an answer', async () => {
  const client = newClient()
  await client.fetchQuery(KEY, offline).catch(() => {})
  expect(relaunch(client).getQueryState(KEY)).toBeUndefined()
})
