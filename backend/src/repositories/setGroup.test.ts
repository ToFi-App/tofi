import { createClient } from '@supabase/supabase-js'
import { beforeEach, expect, it, vi } from 'vitest'
import { transactionGroupRepository } from './transactionGroupRepository.js'

/** The one member row for the transaction, as the database would hold it. */
let row: { id: string; group_id: string; plaid_transaction_id: string; manual_transaction_id: null } | null
let methods: string[]

const fakePostgrest = async (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
  const method = init?.method ?? 'GET'
  methods.push(method)
  if (method === 'DELETE') {
    row = null
    return new Response(null, { status: 204 })
  }
  if (method === 'POST') {
    if (row) return Response.json({ code: '23505', message: 'duplicate key value' }, { status: 409 })
    const [added] = JSON.parse(String(init?.body)) as Array<{ group_id: string }>
    row = { id: 'member', group_id: added.group_id, plaid_transaction_id: 'txn', manual_transaction_id: null }
  }
  return Response.json(row ? [row] : [])
}
vi.mock('../lib/supabase/scopedClient.js', () => ({
  getScopedClient: () => createClient('http://localhost:1', 'anon', { auth: { persistSession: false }, global: { fetch: fakePostgrest } }),
}))
const set = (groupId: string | null) =>
  transactionGroupRepository.setGroup('jwt', 'user-1', { plaidTransactionId: 'txn', manualTransactionId: null }, groupId)

beforeEach(() => {
  row = null
  methods = []
})

it('adds, moves and removes', async () => {
  expect((await set('trip'))?.groupId).toBe('trip')
  expect((await set('home'))?.groupId).toBe('home')
  expect(await set(null)).toBeNull()
  expect(row).toBeNull()
})

it('changes nothing when the same request comes twice', async () => {
  await set('trip')
  methods = []
  expect((await set('trip'))?.groupId).toBe('trip')
  expect(methods).toEqual(['GET'])
  await set(null)
  expect(await set(null)).toBeNull()
})
