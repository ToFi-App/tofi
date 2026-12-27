import { createClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { budgetRepository } from './budgetRepository.js'
import { manualTransactionRepository } from './manualTransactionRepository.js'
import { transactionGroupRepository } from './transactionGroupRepository.js'
import { transactionOverrideRepository } from './transactionOverrideRepository.js'
import { transferDismissalRepository } from './transferDismissalRepository.js'
import { transferRepository } from './transferRepository.js'
import { vendorMappingRepository } from './vendorMappingRepository.js'

/** Supabase's default limit on the rows one request returns. */
const SERVER_CAP = 1000

let rowCount: number
let failFrom: number | null
let requests: URL[]

/** The real client against a stand-in for PostgREST that, like it, cuts long answers short silently. */
const fakePostgrest = async (input: string | URL | Request): Promise<Response> => {
  const url = new URL(input instanceof Request ? input.url : input)
  requests.push(url)
  const offset = Number(url.searchParams.get('offset') ?? 0)
  const limit = Math.min(Number(url.searchParams.get('limit') ?? Infinity), SERVER_CAP)
  if (failFrom !== null && offset >= failFrom) return Response.json({ message: 'database is down' }, { status: 500 })
  const length = Math.max(0, Math.min(limit, rowCount - offset))
  return Response.json(Array.from({ length }, (_, i) => ({ id: `row-${offset + i}` })))
}

vi.mock('../lib/supabase/scopedClient.js', () => ({
  getScopedClient: () => createClient('http://localhost:1', 'anon', { auth: { persistSession: false }, global: { fetch: fakePostgrest } }),
}))

const LISTS: Array<[string, () => Promise<Array<{ id: string }>>]> = [
  ['transfers', () => transferRepository.list('jwt')],
  ['transaction_overrides', () => transactionOverrideRepository.list('jwt')],
  ['manual_transactions', () => manualTransactionRepository.list('jwt')],
  ['transfer_dismissals', () => transferDismissalRepository.list('jwt')],
  ['vendor_mappings', () => vendorMappingRepository.list('jwt')],
  ['budgets', () => budgetRepository.list('jwt')],
  ['transaction_group_members', async () => (await transactionGroupRepository.list('jwt')).members],
]

beforeEach(() => {
  rowCount = 2345
  failFrom = null
  requests = []
})

const requestsTo = (table: string) => requests.filter((url) => url.pathname.endsWith(`/${table}`))

describe.each(LISTS)('%s', (table, list) => {
  it('returns every row past the limit, once each', async () => {
    const ids = (await list()).map((row) => row.id)
    expect(ids).toEqual(Array.from({ length: 2345 }, (_, i) => `row-${i}`))
  })

  it('sorts by a unique column last, so pages cannot overlap', async () => {
    await list()
    for (const url of requestsTo(table)) expect(url.searchParams.get('order')).toMatch(/(^|,)id\.asc$/)
  })

  it('takes one request when everything fits in it', async () => {
    rowCount = 12
    expect(await list()).toHaveLength(12)
    expect(requestsTo(table)).toHaveLength(1)
  })

  it('fails rather than returning part of the list', async () => {
    failFrom = 1000
    await expect(list()).rejects.toMatchObject({ message: 'database is down' })
  })
})
