import { createTRPCProxyClient, TRPCClientError, type TRPCLink } from '@trpc/client'
import { observable } from '@trpc/server/observable'
import { beforeEach, expect, it } from 'vitest'
import type { AppRouter } from '@/types/backend'
import { newRowsLink } from './newRowsLink'

const PETS = 'a5f2b3c0-1234-4a1b-8a1b-000000000001'
const TRIP = 'a5f2b3c0-1234-4a1b-8a1b-000000000002'
const pets = { id: PETS, name: 'Pets', color: '#EAB308', icon: 'home' }

/** Calls that have reached the server, in order, each answered by the test. */
let sent: { path: string; answer: () => void; fail: () => void }[]
const server: TRPCLink<AppRouter> = () => ({ op }) =>
  observable((observer) => {
    sent.push({
      path: op.path,
      answer: () => {
        observer.next({ result: { type: 'data', data: null } })
        observer.complete()
      },
      fail: () => observer.error(TRPCClientError.from(new Error('offline'))),
    })
  })

const connect = () => createTRPCProxyClient<AppRouter>({ links: [newRowsLink(), server] })
const paths = () => sent.map((call) => call.path)
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

const categorize = (client: ReturnType<typeof connect>, categoryId: string) =>
  client.transactionOverrides.upsert.mutate({ plaidTransactionId: 'vet', categoryId, subcategoryId: null, note: null })

beforeEach(() => {
  sent = []
})

it('holds a save that uses a new category until the category exists', async () => {
  const client = connect()
  const created = client.categories.create.mutate(pets)
  const saved = categorize(client, PETS)
  await settle()
  expect(paths()).toEqual(['categories.create'])

  sent[0].answer()
  await created
  await settle()
  expect(paths()).toEqual(['categories.create', 'transactionOverrides.upsert'])
  sent[1].answer()
  await saved
})

it('holds transactions added to a new group', async () => {
  const client = connect()
  void client.transactionGroups.create.mutate({ id: TRIP, name: 'Trip', color: '#EAB308', icon: null })
  void client.transactionGroups.addMembers.mutate({ groupId: TRIP, members: [{ plaidTransactionId: 'hotel', manualTransactionId: null }] })
  await settle()
  expect(paths()).toEqual(['transactionGroups.create'])
  sent[0].answer()
  await settle()
  expect(paths()).toEqual(['transactionGroups.create', 'transactionGroups.addMembers'])
})

it('holds nothing else', async () => {
  const client = connect()
  void client.categories.create.mutate(pets)
  void categorize(client, TRIP)
  void client.categories.list.query()
  await settle()
  expect(paths()).toEqual(['categories.create', 'transactionOverrides.upsert', 'categories.list'])
})

it('fails a held save when the category fails, and lets both be sent again', async () => {
  const client = connect()
  const created = client.categories.create.mutate(pets)
  const saved = categorize(client, PETS)
  const failures = Promise.allSettled([created, saved])
  await settle()
  sent[0].fail()
  expect((await failures).map((r) => (r as PromiseRejectedResult).reason.message)).toEqual([
    'offline',
    "Something new this uses hasn't been saved yet.",
  ])
  expect(paths()).toEqual(['categories.create'])

  void client.categories.create.mutate(pets)
  void categorize(client, PETS)
  await settle()
  expect(paths()).toEqual(['categories.create', 'categories.create'])
  sent[1].answer()
  await settle()
  expect(paths()).toEqual(['categories.create', 'categories.create', 'transactionOverrides.upsert'])
})
