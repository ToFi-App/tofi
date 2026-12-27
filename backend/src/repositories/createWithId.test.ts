import { createClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { categoryRepository } from './categoryRepository.js'
import { manualTransactionRepository } from './manualTransactionRepository.js'
import { transactionGroupRepository } from './transactionGroupRepository.js'

const ID = 'a5f2b3c0-1234-4a1b-8a1b-000000000001'
/** Rows by id; `hidden` ones belong to someone else, so row-level security keeps them out of reads. */
let rows: Map<string, { hidden: boolean }>
let inserted: Array<Record<string, unknown>>

const fakePostgrest = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
  if (init?.method === 'POST') {
    const row = JSON.parse(String(init.body)) as Record<string, unknown>
    const id = (row.id as string | undefined) ?? 'made-by-the-database'
    if (rows.has(id)) return Response.json({ code: '23505', message: 'duplicate key value' }, { status: 409 })
    inserted.push(row)
    rows.set(id, { hidden: false })
    return Response.json({ id })
  }
  const id = new URL(input instanceof Request ? input.url : input).searchParams.get('id')!.replace('eq.', '')
  const row = rows.get(id)
  return Response.json(row && !row.hidden ? [{ id }] : [])
}

vi.mock('../lib/supabase/scopedClient.js', () => ({
  getScopedClient: () => createClient('http://localhost:1', 'anon', { auth: { persistSession: false }, global: { fetch: fakePostgrest } }),
}))

beforeEach(() => {
  rows = new Map()
  inserted = []
})

describe.each([
  ['categories', (id?: string) => categoryRepository.create('jwt', 'user-1', { ...(id ? { id } : {}), name: 'Pets', color: '#EAB308', icon: 'home' })],
  ['transaction groups', (id?: string) => transactionGroupRepository.create('jwt', 'user-1', { ...(id ? { id } : {}), name: 'Trip', color: '#EAB308', icon: null })],
  [
    'manual transactions',
    (id?: string) =>
      manualTransactionRepository.create('jwt', 'user-1', {
        ...(id ? { id } : {}), amount: '5.00', type: 'expense', categoryId: null, subcategoryId: null, date: '2026-06-21', note: null,
      }),
  ],
])('creating %s', (_name, create) => {
  it('uses the id it is given, and leaves it to the database otherwise', async () => {
    expect((await create(ID)).id).toBe(ID)
    expect((await create()).id).toBe('made-by-the-database')
    expect(inserted[1]).not.toHaveProperty('id')
  })

  it('returns the saved row when the same create is sent again', async () => {
    await create(ID)
    expect((await create(ID)).id).toBe(ID)
    expect(inserted).toHaveLength(1)
  })

  it('fails on an id that belongs to someone else', async () => {
    rows.set(ID, { hidden: true })
    await expect(create(ID)).rejects.toMatchObject({ code: '23505' })
  })
})

it('updates nothing, without failing, when a manual transaction is gone', async () => {
  expect(await manualTransactionRepository.update('jwt', ID, { amount: '5.00' })).toBeNull()
})
