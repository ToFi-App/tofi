import { beforeEach, describe, expect, it, vi } from 'vitest'

// Hoisted with the mocks, so the fake store exists by the time announce.ts creates its MMKV.
const backing = vi.hoisted(() => new Map<string, string | number | boolean>())

vi.mock('react-native-mmkv', () => {
  const store = backing
  class FakeMMKV {
    getBoolean(key: string) {
      const value = store.get(key)
      return typeof value === 'boolean' ? value : undefined
    }
    set(key: string, value: string | number | boolean) {
      store.set(key, value)
    }
    delete(key: string) {
      store.delete(key)
    }
  }
  return { MMKV: FakeMMKV }
})

const notifications = vi.hoisted(() => ({
  scheduleNotificationAsync: vi.fn(async (_request: unknown) => 'id'),
  setBadgeCountAsync: vi.fn(async (_count: number) => true),
  getPresentedNotificationsAsync: vi.fn(async () => [] as unknown[]),
  dismissNotificationAsync: vi.fn(async (_id: string) => undefined),
}))
vi.mock('expo-notifications', () => notifications)

const permission = vi.hoisted(() => ({ granted: true }))
vi.mock('@/lib/notifications/permission', () => ({
  readNotificationPermission: async () => ({ granted: permission.granted, canAskAgain: false }),
}))
vi.mock('@/lib/featureFlags/client', () => ({ featureFlagClient: null }))

import { announceYearWrap, isYearWrapSeen, markYearWrapSeen } from './announce'

const december = new Date(2026, 11, 3)

beforeEach(() => {
  backing.clear()
  permission.granted = true
  for (const fn of Object.values(notifications)) fn.mockClear()
})

describe('announceYearWrap', () => {
  it('sends the notification once, with the badge, however often it runs', async () => {
    await announceYearWrap(true, december)
    await announceYearWrap(true, december)
    expect(notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1)
    expect(notifications.scheduleNotificationAsync.mock.calls[0][0]).toMatchObject({
      content: { title: 'Your 2026 in ToFi is ready ✨', data: { type: 'year-wrap' }, badge: 1 },
      trigger: null,
    })
    expect(notifications.setBadgeCountAsync.mock.calls).toEqual([[1]])
  })

  it('stays quiet while the flag is off or without permission', async () => {
    await announceYearWrap(false, december)
    permission.granted = false
    await announceYearWrap(true, december)
    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled()
    expect(notifications.setBadgeCountAsync).not.toHaveBeenCalled()
  })

  it('takes the badge down when the flag goes off', async () => {
    await announceYearWrap(true, december)
    await announceYearWrap(false, december)
    expect(notifications.setBadgeCountAsync.mock.calls).toEqual([[1], [0]])
  })

  it('announces each year’s recap afresh', async () => {
    await announceYearWrap(true, december)
    await markYearWrapSeen(december)
    await announceYearWrap(true, new Date(2027, 11, 3))
    expect(notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2)
  })
})

describe('markYearWrapSeen', () => {
  it('clears the badge and the waiting notification, and never announces again', async () => {
    await announceYearWrap(true, december)
    notifications.getPresentedNotificationsAsync.mockResolvedValueOnce([
      { request: { identifier: 'wrap', content: { data: { type: 'year-wrap' } } } },
      { request: { identifier: 'budget', content: { data: {} } } },
    ])
    await markYearWrapSeen(december)
    expect(isYearWrapSeen(december)).toBe(true)
    expect(notifications.setBadgeCountAsync.mock.calls).toEqual([[1], [0]])
    expect(notifications.dismissNotificationAsync.mock.calls).toEqual([['wrap']])

    await announceYearWrap(true, december)
    expect(notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1)
    expect(notifications.setBadgeCountAsync).toHaveBeenCalledTimes(2)
  })
})
