import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const updates = vi.hoisted(() => ({
  isEnabled: true,
  checkForUpdateAsync: vi.fn(async () => ({ isAvailable: true })),
  fetchUpdateAsync: vi.fn(async () => ({ isNew: true })),
}))
vi.mock('expo-updates', () => updates)

import { fetchUpdateInBackground, UPDATE_FETCH_TIMEOUT_MS } from './fetchUpdate'

beforeEach(() => {
  updates.isEnabled = true
  updates.checkForUpdateAsync.mockReset().mockResolvedValue({ isAvailable: true })
  updates.fetchUpdateAsync.mockReset().mockResolvedValue({ isNew: true })
})
afterEach(() => vi.useRealTimers())

describe('fetchUpdateInBackground', () => {
  it('downloads a waiting update', async () => {
    expect(await fetchUpdateInBackground()).toBe('fetched')
    expect(updates.fetchUpdateAsync).toHaveBeenCalledTimes(1)
  })

  it('downloads nothing when there is no update', async () => {
    updates.checkForUpdateAsync.mockResolvedValue({ isAvailable: false })
    expect(await fetchUpdateInBackground()).toBe('none')
    expect(updates.fetchUpdateAsync).not.toHaveBeenCalled()
  })

  it('does nothing where updates are off, as in development', async () => {
    updates.isEnabled = false
    expect(await fetchUpdateInBackground()).toBe('skipped')
    expect(updates.checkForUpdateAsync).not.toHaveBeenCalled()
  })

  it('stops waiting on a slow download, leaving the rest of the wake to the budget check', async () => {
    vi.useFakeTimers()
    updates.fetchUpdateAsync.mockReturnValue(new Promise(() => {}))
    const result = fetchUpdateInBackground()
    await vi.advanceTimersByTimeAsync(UPDATE_FETCH_TIMEOUT_MS)
    expect(await result).toBe('timed-out')
  })
})
