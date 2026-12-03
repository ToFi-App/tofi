import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const notifications = vi.hoisted(() => ({
  getPermissionsAsync: vi.fn(),
  requestPermissionsAsync: vi.fn(),
  getExpoPushTokenAsync: vi.fn(),
}))
const api = vi.hoisted(() => ({ register: vi.fn(), unregister: vi.fn() }))

vi.mock('expo-notifications', () => notifications)
vi.mock('expo-constants', () => ({ default: { expoConfig: { extra: { eas: { projectId: 'project-1' } } } } }))
vi.mock('@/lib/observability/log', () => ({ reportError: vi.fn() }))
vi.mock('@/lib/api/client', () => ({
  createHeadlessApiClient: () => ({
    notifications: {
      registerPushToken: { mutate: api.register },
      unregisterPushToken: { mutate: api.unregister },
    },
  }),
}))
vi.mock('react-native-mmkv', () => {
  const values = new Map<string, string>()
  class FakeMMKV {
    getString(key: string) {
      return values.get(key)
    }
    set(key: string, value: string) {
      values.set(key, value)
    }
    delete(key: string) {
      values.delete(key)
    }
  }
  return { MMKV: FakeMMKV }
})

const TOKEN = 'ExponentPushToken[abc]'

describe('pushToken', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    notifications.getPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true })
    notifications.getExpoPushTokenAsync.mockResolvedValue({ data: TOKEN })
    api.register.mockResolvedValue(undefined)
    api.unregister.mockResolvedValue(undefined)
    const { forgetPushToken } = await import('./pushToken')
    forgetPushToken()
  })

  afterEach(() => vi.useRealTimers())

  // The permission prompt belongs to flows the user started; this runs on every launch.
  it('does nothing without permission and never asks for it', async () => {
    notifications.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true })
    const { syncPushToken } = await import('./pushToken')

    expect(await syncPushToken('user-1')).toBe('no-permission')
    expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled()
    expect(notifications.getExpoPushTokenAsync).not.toHaveBeenCalled()
  })

  it('registers once permission is granted, then skips the backend while nothing changes', async () => {
    notifications.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: true })
    const { syncPushToken } = await import('./pushToken')

    expect(await syncPushToken('user-1')).toBe('no-permission')
    expect(await syncPushToken('user-1')).toBe('registered')
    expect(notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'project-1' })
    expect(api.register).toHaveBeenCalledWith({ token: TOKEN })
    expect(await syncPushToken('user-1')).toBe('unchanged')
    expect(api.register).toHaveBeenCalledTimes(1)
  })

  it('registers again when a different user signs in on the same install', async () => {
    const { syncPushToken } = await import('./pushToken')

    await syncPushToken('user-1')
    expect(await syncPushToken('user-2')).toBe('registered')
    expect(api.register).toHaveBeenCalledTimes(2)
  })

  it('retries on the next sync after the backend call fails', async () => {
    api.register.mockRejectedValueOnce(new Error('offline'))
    const { syncPushToken } = await import('./pushToken')

    expect(await syncPushToken('user-1')).toBe('failed')
    expect(await syncPushToken('user-1')).toBe('registered')
  })

  it('lets sign-out go ahead when the server never answers', async () => {
    vi.useFakeTimers()
    api.unregister.mockReturnValue(new Promise(() => {}))
    const { syncPushToken, unregisterPushToken, UNREGISTER_TIMEOUT_MS } = await import('./pushToken')
    await syncPushToken('user-1')

    let done = false
    const pending = unregisterPushToken().then(() => {
      done = true
    })
    await vi.advanceTimersByTimeAsync(UNREGISTER_TIMEOUT_MS)
    await pending

    expect(done).toBe(true)
    expect(api.unregister).toHaveBeenCalledWith({ token: TOKEN })
    // The local record is gone, so the next sign-in registers afresh.
    vi.useRealTimers()
    expect(await syncPushToken('user-1')).toBe('registered')
  })
})
