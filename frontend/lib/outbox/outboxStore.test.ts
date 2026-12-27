import { beforeEach, describe, expect, it } from 'vitest'
import { createOutbox, sendInOrder, withQueued, type OutboxConnection } from './outboxStore'
import type { ManualTransaction } from '@/types/domain'

const lunch: ManualTransaction = { id: 'lunch', amount: '12.00', type: 'expense', categoryId: null, subcategoryId: null, date: '2026-06-17', note: 'Lunch' }
const taxi: ManualTransaction = { ...lunch, id: 'taxi', note: 'Taxi' }

const refusal = (status: number) => Object.assign(new Error(`status ${status}`), { data: { httpStatus: status } })
const offline = () => new Error('Network request failed')

/** The phone's storage, which outlives the app. */
let disk: Map<string, string>
/** A pretend server that, like the real one, returns the saved row when an id is sent twice. */
let server: Map<string, ManualTransaction>
let calls: string[]
/** What goes wrong with the next calls, in order. `lost`: saved, but the answer never arrives. */
let trouble: (Error | 'lost' | (() => void) | null)[]
let shown: string[]
let refused: string[]

const keyOf = (row: ManualTransaction) => row.id

function connect(): OutboxConnection<ManualTransaction> {
  async function answer<T>(name: string, work: () => T): Promise<T> {
    calls.push(name)
    const problem = trouble.shift() ?? null
    if (problem instanceof Error) throw problem
    const result = work()
    if (problem === 'lost') throw offline()
    if (typeof problem === 'function') problem()
    return result
  }
  return {
    create: (input) => answer(`create ${input.id}`, () => server.get(input.id) ?? (server.set(input.id, input), input)),
    update: (input) =>
      answer(`update ${input.id}`, () => {
        if (!server.has(input.id)) throw refusal(404)
        server.set(input.id, input)
        return input
      }),
    delete: ({ id }) => answer(`delete ${id}`, () => server.delete(id)),
    onSaved: (row) => shown.push(`${row.id} ${row.amount}`),
    onDeleted: ({ id }) => shown.push(`${id} gone`),
    onRefused: (error) => refused.push(error.message),
  }
}

function launch(user = 'me') {
  const outbox = createOutbox<ManualTransaction>(
    {
      getString: (key) => disk.get(key),
      set: (key, value) => void disk.set(key, value),
      delete: (key) => void disk.delete(key),
    },
    { storageKey: 'queue', keyOf, keepsRefused: true },
  )
  const flush = sendInOrder([[outbox]])
  outbox.open(user, connect())
  return { ...outbox, flush }
}
const states = (outbox: ReturnType<typeof launch>) => outbox.getSnapshot().map((e) => `${e.input.id} ${e.state}`)

beforeEach(() => {
  disk = new Map()
  server = new Map()
  calls = []
  trouble = []
  shown = []
  refused = []
})

it('sends a transaction straight away when there is a connection', async () => {
  const outbox = launch()
  outbox.add(lunch)
  expect(states(outbox)).toEqual(['lunch sending'])
  await outbox.flush()
  expect(server.get('lunch')).toEqual(lunch)
  expect(shown).toEqual(['lunch 12.00'])
  expect(outbox.getSnapshot()).toEqual([])
  expect(disk.size).toBe(0)
})

it('keeps what was added offline through a restart, and sends it once back online', async () => {
  const outbox = launch()
  trouble = [offline(), offline(), offline(), offline()]
  outbox.add(lunch)
  outbox.add(taxi)
  await outbox.flush()
  expect(states(outbox)).toEqual(['lunch waiting', 'taxi waiting'])
  expect(server.size).toBe(0)

  trouble = []
  const relaunched = launch()
  expect(states(relaunched)).toEqual(['lunch waiting', 'taxi waiting'])
  await relaunched.flush()
  expect([...server.keys()]).toEqual(['lunch', 'taxi'])
  expect(relaunched.getSnapshot()).toEqual([])
})

it('keeps one that was still being sent when the app was closed', async () => {
  const outbox = launch()
  outbox.add(lunch)
  expect(states(launch())).toEqual(['lunch waiting'])
})

it('stops at the first one that cannot reach the server', async () => {
  const outbox = launch()
  trouble = [offline(), offline(), offline(), offline()]
  outbox.add(lunch)
  outbox.add(taxi)
  await outbox.flush()
  calls = []
  trouble = [offline()]
  await outbox.flush()
  expect(calls).toEqual(['create lunch'])
})

it('gets on with the rest when the server fails on one', async () => {
  const outbox = launch()
  trouble = [offline(), offline(), offline(), offline()]
  outbox.add(lunch)
  outbox.add(taxi)
  await outbox.flush()
  trouble = [refusal(500)]
  await outbox.flush()
  expect([...server.keys()]).toEqual(['taxi'])
  expect(states(outbox)).toEqual(['lunch waiting'])
})

it('saves one transaction, not two, when the answer to the first try was lost', async () => {
  const outbox = launch()
  trouble = ['lost', 'lost']
  outbox.add(lunch)
  await outbox.flush()
  expect(server.size).toBe(1)
  expect(outbox.getSnapshot()).toHaveLength(1)
  await outbox.flush()
  expect(server.size).toBe(1)
  expect(outbox.getSnapshot()).toEqual([])
})

describe('changing one still in the queue', () => {
  it('sends the new version, even if the server had already saved the old one', async () => {
    const outbox = launch()
    trouble = ['lost', 'lost']
    outbox.add(lunch)
    await outbox.flush()
    outbox.save({ ...lunch, amount: '15.00' })
    await outbox.flush()
    expect(server.get('lunch')?.amount).toBe('15.00')
    expect(outbox.getSnapshot()).toEqual([])
  })

  it('does not lose a change made while it is being sent', async () => {
    const outbox = launch()
    trouble = [() => outbox.save({ ...lunch, amount: '15.00' })]
    outbox.add(lunch)
    await outbox.flush()
    expect(server.get('lunch')?.amount).toBe('15.00')
    expect(shown).toEqual(['lunch 15.00'])
  })
})

describe('changing one the server already has', () => {
  const dearer = { ...lunch, amount: '15.00' }
  beforeEach(() => void server.set('lunch', lunch))

  it('keeps an edit made offline through a restart, and sends it once back online', async () => {
    const outbox = launch()
    trouble = [offline(), offline()]
    outbox.save(dearer)
    await outbox.flush()
    expect(withQueued([lunch], outbox.getSnapshot(), keyOf)).toEqual([{ ...dearer, unsaved: 'waiting' }])

    const relaunched = launch()
    await relaunched.flush()
    expect(server.get('lunch')).toEqual(dearer)
    expect(shown).toEqual(['lunch 15.00'])
    expect(relaunched.getSnapshot()).toEqual([])
  })

  it('sends only the last of several edits', async () => {
    const outbox = launch()
    trouble = [offline(), offline()]
    outbox.save(dearer)
    await outbox.flush()
    calls = []
    trouble = [offline()]
    outbox.save({ ...lunch, amount: '20.00' })
    await outbox.flush()
    await outbox.flush()
    expect(calls.every((call) => call === 'update lunch')).toBe(true)
    expect(server.get('lunch')?.amount).toBe('20.00')
  })

  it('deletes offline, hiding it meanwhile', async () => {
    const outbox = launch()
    trouble = [offline(), offline()]
    outbox.remove(lunch)
    await outbox.flush()
    expect(withQueued([lunch], outbox.getSnapshot(), keyOf)).toEqual([])
    expect(server.has('lunch')).toBe(true)

    const relaunched = launch()
    await relaunched.flush()
    expect(server.has('lunch')).toBe(false)
    expect(shown).toEqual(['lunch gone'])
  })

  it('deletes one that was edited first, without sending the edit', async () => {
    const outbox = launch()
    trouble = [offline(), offline()]
    outbox.save(dearer)
    await outbox.flush()
    calls = []
    outbox.remove(dearer)
    await outbox.flush()
    expect(calls).toEqual(['delete lunch'])
    expect(server.has('lunch')).toBe(false)
  })

  it.each([
    ['an edit', (outbox: ReturnType<typeof launch>) => outbox.save(dearer)],
    ['a deletion', (outbox: ReturnType<typeof launch>) => outbox.remove(lunch)],
  ])('undoes %s the server refuses, says so once and stops', async (_name, act) => {
    const outbox = launch()
    trouble = [refusal(400)]
    act(outbox)
    await outbox.flush()
    await outbox.flush()
    expect(withQueued([lunch], outbox.getSnapshot(), keyOf)).toEqual([lunch])
    expect(refused).toEqual(['status 400'])
    expect(calls).toHaveLength(1)
  })

  it('gives up on an edit to one deleted on another device', async () => {
    server.clear()
    const outbox = launch()
    outbox.save(dearer)
    await outbox.flush()
    expect(refused).toEqual(['status 404'])
    expect(outbox.getSnapshot()).toEqual([])
    expect(server.size).toBe(0)
  })
})

describe('deleting one still in the queue', () => {
  it('removes it from the server too, in case it got there', async () => {
    const outbox = launch()
    trouble = ['lost', 'lost']
    outbox.add(lunch)
    await outbox.flush()
    outbox.remove(lunch)
    expect(withQueued([lunch], outbox.getSnapshot(), keyOf)).toEqual([])
    await outbox.flush()
    expect(server.size).toBe(0)
    expect(outbox.getSnapshot()).toEqual([])
  })

  it('works while it is being sent', async () => {
    const outbox = launch()
    trouble = [() => outbox.remove(lunch)]
    outbox.add(lunch)
    await outbox.flush()
    expect(server.size).toBe(0)
    expect(shown).toEqual(['lunch gone'])
  })
})

it('keeps a row that is put back while it is being deleted', async () => {
  server.set('lunch', lunch)
  const outbox = launch()
  trouble = [() => outbox.save({ ...lunch, note: 'Changed' })]
  outbox.remove(lunch)
  // Gone from the server by then, so this asks for the row to be made again.
  await outbox.flush()
  expect(calls).toEqual(['delete lunch', 'update lunch'])
})

describe('when the server says no', () => {
  it('keeps it, says so once, and tries again only after a change', async () => {
    const outbox = launch()
    trouble = [refusal(400)]
    outbox.add(lunch)
    await outbox.flush()
    await outbox.flush()
    expect(states(outbox)).toEqual(['lunch refused'])
    expect(refused).toEqual(['status 400'])
    expect(calls).toEqual(['create lunch'])

    outbox.save(lunch)
    await outbox.flush()
    expect(server.has('lunch')).toBe(true)
    expect(outbox.getSnapshot()).toEqual([])
  })

  it.each([401, 408, 429, 500, 503])('waits rather than giving up on a %i, which passes by itself', async (status) => {
    const outbox = launch()
    trouble = [refusal(status), refusal(status)]
    outbox.add(lunch)
    await outbox.flush()
    expect(states(outbox)).toEqual(['lunch waiting'])
    expect(refused).toEqual([])
  })
})

describe('whose queue it is', () => {
  it('survives the session dropping, for the same user', async () => {
    const outbox = launch()
    trouble = [offline(), offline()]
    outbox.add(lunch)
    await outbox.flush()
    outbox.close()
    expect(outbox.getSnapshot()).toEqual([])
    outbox.open('me', connect())
    expect(states(outbox)).toEqual(['lunch waiting'])
  })

  it('is never shown to or sent for someone else, and is gone after that', async () => {
    const outbox = launch()
    trouble = [offline(), offline()]
    outbox.add(lunch)
    await outbox.flush()
    outbox.close()
    calls = []
    outbox.open('someone-else', connect())
    await outbox.flush()
    expect(outbox.getSnapshot()).toEqual([])
    expect(calls).toEqual([])
    expect(launch('me').getSnapshot()).toEqual([])
  })

  it('puts nothing in the next user’s list when an answer arrives after a sign-out', async () => {
    const outbox = launch()
    trouble = [() => outbox.close()]
    outbox.add(lunch)
    await outbox.flush()
    expect(shown).toEqual([])
  })

  it('is erased by signing out', () => {
    const outbox = launch()
    outbox.add(lunch)
    outbox.close()
    outbox.clear()
    expect(disk.size).toBe(0)
  })
})

it('shows the queued version of a transaction once, and says when it is not saved', () => {
  const entry = { input: { ...lunch, amount: '15.00' }, attempted: true, edited: true, deleted: false }
  expect(withQueued([lunch, taxi], [{ ...entry, state: 'waiting' }], keyOf)).toEqual([{ ...lunch, amount: '15.00', unsaved: 'waiting' }, taxi])
  expect(withQueued([], [{ ...entry, state: 'sending' }], keyOf)).toEqual([{ ...lunch, amount: '15.00' }])
})
