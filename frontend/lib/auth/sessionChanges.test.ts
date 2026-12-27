import { createClient, type Session } from '@supabase/supabase-js'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { parseStoredSession, watchSession } from './sessionChanges'
import { shouldResetCache } from './shouldResetCache'

/**
 * Runs the real Supabase client over a pretend Keychain and network, because what matters is what it
 * reports when it can't refresh, and that is easy to get wrong in a mock.
 */
const KEY = 'session'
let keychain: Map<string, string>
let network: 'down' | 'up' | 'rejects'
let stops: (() => void)[]

const session = (expiresIn: number) =>
  ({
    access_token: 'old', refresh_token: 'refresh', token_type: 'bearer', expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + expiresIn, user: { id: 'alice', email: 'a@example.com' },
  }) as Session

const fakeFetch = async (input: RequestInfo | URL) => {
  if (network === 'down') throw new TypeError('Network request failed')
  if (network === 'rejects') return Response.json({ error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }, { status: 400 })
  if (String(input).includes('/logout')) return new Response(null, { status: 204 })
  return Response.json({ ...session(3600), access_token: 'new' })
}

function launch() {
  const client = createClient('http://auth.test', 'anon', {
    auth: {
      storageKey: KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false,
      storage: {
        getItem: async (key) => keychain.get(key) ?? null,
        setItem: async (key, value) => void keychain.set(key, value),
        removeItem: async (key) => void keychain.delete(key),
      },
    },
    global: { fetch: fakeFetch as typeof fetch },
  })
  const seen: (string | null)[] = []
  const stop = watchSession(
    client.auth,
    async () => parseStoredSession(keychain.get(KEY) ?? null),
    (current) => seen.push(current && `${current.user.id} ${current.access_token}`),
  )
  stops.push(stop, () => void client.auth.stopAutoRefresh())
  return { client, seen }
}
/** Whether any of these reports would have emptied the saved data. */
const wipes = (seen: (string | null)[]) => {
  let previous: string | null | undefined
  return seen.some((entry) => {
    const user = entry?.split(' ')[0] ?? null
    const wipe = shouldResetCache(previous, user)
    previous = user
    return wipe
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  keychain = new Map()
  network = 'up'
  stops = []
})
afterEach(() => {
  stops.forEach((stop) => stop())
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('is signed in at once when opened offline with an expired token, and stays so', async () => {
  keychain.set(KEY, JSON.stringify(session(-7200)))
  network = 'down'
  const { client, seen } = launch()
  await vi.advanceTimersByTimeAsync(0)
  expect(seen).toEqual(['alice old'])

  await vi.advanceTimersByTimeAsync(60_000)
  const asked = client.auth.getSession()
  await vi.advanceTimersByTimeAsync(60_000)
  // The library's own answer, which is what used to open the login page.
  expect((await asked).data.session).toBeNull()
  expect(new Set(seen)).toEqual(new Set(['alice old']))
})

it('picks up a new token when the network returns, without emptying the saved data', async () => {
  keychain.set(KEY, JSON.stringify(session(-7200)))
  network = 'down'
  const { seen } = launch()
  await vi.advanceTimersByTimeAsync(60_000)
  network = 'up'
  await vi.advanceTimersByTimeAsync(120_000)
  expect(seen.at(-1)).toBe('alice new')
  expect(wipes(seen)).toBe(false)
})

it('signs out when the server rejects the session', async () => {
  keychain.set(KEY, JSON.stringify(session(-7200)))
  network = 'rejects'
  const { seen } = launch()
  await vi.advanceTimersByTimeAsync(5_000)
  expect(seen[0]).toBe('alice old')
  expect(seen.at(-1)).toBeNull()
  expect(keychain.has(KEY)).toBe(false)
})

it('signs out when the user does, and empties the saved data', async () => {
  keychain.set(KEY, JSON.stringify(session(3600)))
  const { client, seen } = launch()
  await vi.advanceTimersByTimeAsync(100)
  await client.auth.signOut()
  await vi.advanceTimersByTimeAsync(100)
  expect(seen.at(-1)).toBeNull()
  expect(wipes(seen)).toBe(true)
})

it('reports nobody when nobody is signed in', async () => {
  const { seen } = launch()
  await vi.advanceTimersByTimeAsync(100)
  expect(new Set(seen)).toEqual(new Set([null]))
})

it('lets a sign-out win over a slower read of the old session', async () => {
  let finishRead!: (stored: Session) => void
  let emit!: (event: 'SIGNED_OUT', session: null) => void
  const seen: unknown[] = []
  watchSession(
    { onAuthStateChange: (listener) => ((emit = listener), { data: { subscription: { unsubscribe: () => {} } } }) },
    () => new Promise((resolve) => (finishRead = resolve)),
    (current) => seen.push(current),
  )
  emit('SIGNED_OUT', null)
  finishRead(session(3600))
  await vi.advanceTimersByTimeAsync(0)
  expect(seen).toEqual([null])
})

it('ignores a stored session it cannot use', () => {
  expect(parseStoredSession(null)).toBeNull()
  expect(parseStoredSession('{broken')).toBeNull()
  expect(parseStoredSession('{"access_token":"x"}')).toBeNull()
})
