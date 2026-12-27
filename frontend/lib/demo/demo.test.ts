import { createTRPCProxyClient } from '@trpc/client'
import { describe, expect, it } from 'vitest'
import type { AppRouter } from '@/types/backend'
import { ACCOUNTS_INPUT, withInstitutionLogos } from '@/lib/accounts/logos'
import { createDemoAuth } from './auth'
import { shiftedDate } from './clock'
import { createSampleData } from '@/lib/sampleData'
import { CARD } from '@/lib/sampleData/ids'
import { demoLink } from './link'
import { createDemoServer } from './server'
import { demo } from './index'

const client = () => createTRPCProxyClient<AppRouter>({ links: [demoLink(createDemoServer(createSampleData()))] })

describe('demo mode', () => {
  it('is off unless a dev build asks for it', () => {
    expect(demo).toBeNull()
  })
})

describe('demo server', () => {
  it('hands over everything on the first sync and nothing on the next', async () => {
    const api = client()
    const first = await api.transactions.sync.mutate({ cursors: {} })
    expect(first.added.length).toBeGreaterThan(500)
    const second = await api.transactions.sync.mutate({ cursors: first.cursors })
    expect(second.added).toEqual([])
  })

  it('keeps an edit until restart', async () => {
    const api = client()
    const before = await api.manualTransactions.list.query()
    const created = await api.manualTransactions.create.mutate({
      amount: '12.00', type: 'expense', categoryId: null, subcategoryId: null, date: '2026-06-17', note: 'Lunch',
    })
    await api.manualTransactions.update.mutate({ id: created.id, amount: '15.00' })
    expect(await api.manualTransactions.list.query()).toContainEqual({ ...created, amount: '15.00' })
    expect(await client().manualTransactions.list.query()).toEqual(before)
  })

  it('hands out copies, so the app cannot change the server’s rows', async () => {
    const api = client()
    const categories = await api.categories.list.query()
    categories[0].name = 'Changed'
    expect((await api.categories.list.query())[0].name).not.toBe('Changed')
  })

  it('drops a disconnected bank’s accounts and brings them back', async () => {
    const api = client()
    const has = async () => (await api.accounts.list.query()).accounts.some((a) => a.account_id === CARD)
    const { itemId } = (await api.accounts.list.query()).accounts.find((a) => a.account_id === CARD)!
    await api.accounts.disconnectInstitution.mutate({ itemId })
    expect(await has()).toBe(false)
    await api.accounts.reconnectInstitution.mutate({ itemId })
    expect(await has()).toBe(true)
  })

  it('sends each bank’s logo once when asked, and on every account when not', async () => {
    const api = client()
    const before = await api.accounts.list.query()
    const after = await api.accounts.list.query(ACCOUNTS_INPUT)
    expect(after.accounts.every((a) => a.institutionLogo === null)).toBe(true)
    expect(withInstitutionLogos(after).accounts).toEqual(before.accounts)
  })

  it('uncategorizes the transactions of a deleted category, keeping their notes', async () => {
    const api = client()
    const { id } = await api.categories.create.mutate({ name: 'Pets', color: '#123456', icon: 'home' })
    await api.transactionOverrides.upsert.mutate({ plaidTransactionId: 'vet', categoryId: id, subcategoryId: null, note: 'Checkup' })
    await api.categories.delete.mutate({ id })
    const override = (await api.transactionOverrides.list.query()).find((o) => o.plaidTransactionId === 'vet')
    expect(override).toMatchObject({ categoryId: null, note: 'Checkup' })
  })

  it('says so when a feature needs the real service', async () => {
    await expect(client().plaidLink.createLinkToken.mutate()).rejects.toThrow('off in demo mode')
  })

  it('names a procedure it has no answer for', async () => {
    await expect(client().budgets.spendCalculations.query({ spendByCategory: {} })).rejects.toThrow('budgets.spendCalculations')
  })
})

describe('demo sign-in', () => {
  it('starts signed in, and can sign out and back in', async () => {
    const { auth } = createDemoAuth()
    const events: string[] = []
    auth.onAuthStateChange((event) => void events.push(event))
    expect((await auth.getSession()).data.session).not.toBeNull()
    await auth.signOut()
    expect((await auth.getSession()).data.session).toBeNull()
    await auth.signInWithIdToken({ provider: 'apple', token: 'demo' })
    expect((await auth.getSession()).data.session).not.toBeNull()
    expect(events).toEqual(['INITIAL_SESSION', 'SIGNED_OUT', 'SIGNED_IN'])
  })
})

describe('demo clock', () => {
  it('moves only now', () => {
    const start = new Date(2026, 5, 18, 9, 41)
    const Shifted = shiftedDate(Date, start)
    expect(new Shifted().getTime() - start.getTime()).toBeLessThan(1000)
    expect(Shifted.now() - start.getTime()).toBeLessThan(1000)
    expect(new Shifted('2024-01-02T00:00:00Z').toISOString()).toBe('2024-01-02T00:00:00.000Z')
    expect(Shifted.UTC(2024, 0, 2)).toBe(Date.UTC(2024, 0, 2))
    expect(new Shifted()).toBeInstanceOf(Date)
  })
})
