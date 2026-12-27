import { afterEach, describe, expect, it } from 'vitest'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { isOptimisticId, optimisticId, resetOptimisticWrites, writeOptimistically, type CachedList } from './optimistic'

/** A real react-query cache in front of a pretend server. */
function setup(initial: string[] | undefined) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } })
  const key = ['list']
  const server = { rows: initial ?? [], fetches: 0 }
  if (initial) client.setQueryData(key, initial)
  const observer = new QueryObserver<string[]>(client, {
    queryKey: key,
    queryFn: async () => {
      server.fetches += 1
      return [...server.rows]
    },
    enabled: initial !== undefined,
  })
  const stop = observer.subscribe(() => {})
  const list: CachedList<string[]> = {
    getData: () => client.getQueryData<string[]>(key),
    setData: (_input, data) => client.setQueryData(key, data),
    cancel: () => client.cancelQueries(key),
    invalidate: () => client.invalidateQueries(key),
  }
  return { client, server, list, key, stop, shown: () => client.getQueryData<string[]>(key) }
}

function deferred<T = void>() {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 5))
const add = (row: string) => (rows: string[]) => [...rows, row]

afterEach(() => resetOptimisticWrites())

describe('writeOptimistically', () => {
  it('shows the change before the server answers, and refetches after', async () => {
    const { server, list, shown } = setup(['a'])
    const reply = deferred()
    const write = writeOptimistically('list', list, { apply: add('b'), request: () => reply.promise })

    expect(shown()).toEqual(['a', 'b'])
    expect(server.fetches).toBe(0)

    server.rows = ['a', 'b', 'from another device']
    reply.resolve()
    await write
    await settle()
    expect(shown()).toEqual(['a', 'b', 'from another device'])
    expect(server.fetches).toBe(1)
  })

  it('puts the list back and passes the error on when the server refuses', async () => {
    const { list, shown } = setup(['a'])
    const write = writeOptimistically('list', list, { apply: add('b'), request: async () => { throw new Error('no') } })
    expect(shown()).toEqual(['a', 'b'])
    await expect(write).rejects.toThrow('no')
    expect(shown()).toEqual(['a'])
  })

  it('undoes only the write that failed when two overlap', async () => {
    const { server, list, shown } = setup(['a'])
    const first = deferred()
    const second = deferred()
    const one = writeOptimistically('list', list, { apply: add('b'), request: () => first.promise })
    const two = writeOptimistically('list', list, { apply: add('c'), request: () => second.promise })
    expect(shown()).toEqual(['a', 'b', 'c'])

    first.reject(new Error('no'))
    await expect(one).rejects.toThrow('no')
    await settle()
    expect(shown()).toEqual(['a', 'c'])
    // Refetching now would drop 'c', which the server hasn't stored yet.
    expect(server.fetches).toBe(0)

    server.rows = ['a', 'c']
    second.resolve()
    await two
    await settle()
    expect(shown()).toEqual(['a', 'c'])
    expect(server.fetches).toBe(1)
  })

  it('swaps a stand-in row for the saved one without waiting for the refetch', async () => {
    const { list, shown } = setup(['a'])
    const other = deferred()
    void writeOptimistically('list', list, { apply: add('c'), request: () => other.promise })
    await writeOptimistically('list', list, {
      apply: add('stand-in'),
      applySaved: (rows, saved) => [...rows, saved],
      request: async () => 'real',
    })
    expect(shown()).toEqual(['a', 'c', 'real'])
    other.resolve()
  })

  it('is not overwritten by a refetch that was already under way', async () => {
    const { client, list, key, shown } = setup(['a'])
    void client.invalidateQueries(key)
    const reply = deferred()
    void writeOptimistically('list', list, { apply: add('b'), request: () => reply.promise })
    await settle()
    expect(shown()).toEqual(['a', 'b'])
    reply.resolve()
  })

  it('just sends the write when the list has not loaded', async () => {
    const { list, shown } = setup(undefined)
    await expect(writeOptimistically('list', list, { apply: add('b'), request: async () => 'ok' })).resolves.toBe('ok')
    expect(shown()).toBeUndefined()
  })

  it("leaves the next user's list alone when a write from before the switch fails", async () => {
    const { client, list, key, shown } = setup(['a'])
    const reply = deferred()
    const write = writeOptimistically('list', list, { apply: add('b'), request: () => reply.promise })
    resetOptimisticWrites()
    client.setQueryData(key, ['someone else'])
    reply.reject(new Error('no'))
    await expect(write).rejects.toThrow('no')
    expect(shown()).toEqual(['someone else'])
  })
})

it('recognises its own stand-in ids and never repeats one', () => {
  expect(isOptimisticId(optimisticId())).toBe(true)
  expect(optimisticId()).not.toBe(optimisticId())
  expect(isOptimisticId('0b0f2c1e-7c5e-4d5a-9a53-0c6b1f3c9a11')).toBe(false)
})
