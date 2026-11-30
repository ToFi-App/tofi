import { beforeEach, describe, expect, it, vi } from 'vitest'

// Lives on globalThis so it survives vi.resetModules(): each test seeds it, then imports seen.ts
// fresh to run its load-time first-launch step against that state.
type Store = Map<string, string | boolean>
const globalWithStore = globalThis as unknown as { __whatsNewStore: Store }
globalWithStore.__whatsNewStore = new Map()

vi.mock('react-native-mmkv', () => {
  const store = (globalThis as unknown as { __whatsNewStore: Store }).__whatsNewStore
  class FakeMMKV {
    getBoolean(key: string) {
      const value = store.get(key)
      return typeof value === 'boolean' ? value : undefined
    }
    getString(key: string) {
      const value = store.get(key)
      return typeof value === 'string' ? value : undefined
    }
    set(key: string, value: string | boolean) {
      store.set(key, value)
    }
  }
  return { MMKV: FakeMMKV }
})

const store = globalWithStore.__whatsNewStore
const older = { id: '1.0.5', items: [] }
const newer = { id: '1.0.6', items: [] }

beforeEach(() => {
  store.clear()
  vi.resetModules()
})

describe('pendingRelease', () => {
  it('shows the latest release to someone who has never closed one', async () => {
    const { pendingRelease } = await import('./seen')
    expect(pendingRelease([older], undefined)).toBe(older)
  })

  it('stays hidden once the latest release has been closed', async () => {
    const { pendingRelease } = await import('./seen')
    expect(pendingRelease([older], '1.0.5')).toBeNull()
  })

  it('comes back when a newer release is added', async () => {
    const { pendingRelease } = await import('./seen')
    expect(pendingRelease([newer, older], '1.0.5')).toBe(newer)
  })

  it('does nothing with no releases', async () => {
    const { pendingRelease } = await import('./seen')
    expect(pendingRelease([], undefined)).toBeNull()
  })
})

describe('first launch', () => {
  it('skips a new install by counting the latest release as seen', async () => {
    const { currentPendingRelease } = await import('./seen')
    expect(currentPendingRelease()).toBeNull()
  })

  it('shows the latest release to someone updating', async () => {
    store.set('install-marker', true)
    const { currentPendingRelease } = await import('./seen')
    const { WHATS_NEW_RELEASES } = await import('./releases')
    expect(currentPendingRelease()).toEqual(WHATS_NEW_RELEASES[0])
  })

  it('stays hidden after closing, until the next release', async () => {
    store.set('install-marker', true)
    const { currentPendingRelease, markReleaseSeen } = await import('./seen')
    markReleaseSeen(currentPendingRelease()!.id)
    expect(currentPendingRelease()).toBeNull()
  })
})

describe('WHATS_NEW_RELEASES', () => {
  it('has unique ids, so closing one never hides another', async () => {
    const { WHATS_NEW_RELEASES } = await import('./releases')
    const ids = WHATS_NEW_RELEASES.map((release) => release.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('keeps every release short enough to fit without scrolling', async () => {
    const { WHATS_NEW_RELEASES } = await import('./releases')
    for (const release of WHATS_NEW_RELEASES) {
      expect(release.items.length).toBeGreaterThan(0)
      expect(release.items.length).toBeLessThanOrEqual(4)
    }
  })
})
