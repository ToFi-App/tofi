import { beforeEach, describe, expect, it, vi } from 'vitest'
import { signedOutEntry } from './signedOutEntry'

const client = { reloadFeatureFlagsAsync: vi.fn(async () => ({})), isFeatureEnabled: vi.fn(() => true as boolean | undefined) }
beforeEach(() => vi.clearAllMocks())

describe('signedOutEntry', () => {
  it('shows someone new what the app does first', async () => {
    await expect(signedOutEntry({ hasSignedInBefore: async () => false, client })).resolves.toBe('/(auth)/welcome')
  })
  it('takes someone who signed in on this phone before straight to sign-in, without waiting on flags', async () => {
    await expect(signedOutEntry({ hasSignedInBefore: async () => true, client })).resolves.toBe('/(auth)/login')
    expect(client.reloadFeatureFlagsAsync).not.toHaveBeenCalled()
  })
  it('goes to sign-in with the flag off, no flag service, or a failure', async () => {
    client.isFeatureEnabled.mockReturnValueOnce(false)
    await expect(signedOutEntry({ hasSignedInBefore: async () => false, client })).resolves.toBe('/(auth)/login')
    await expect(signedOutEntry({ hasSignedInBefore: async () => false, client: null })).resolves.toBe('/(auth)/login')
    await expect(signedOutEntry({ hasSignedInBefore: async () => Promise.reject(new Error('keychain')), client })).resolves.toBe('/(auth)/login')
  })
  it("doesn't keep someone offline waiting", async () => {
    vi.useFakeTimers()
    client.reloadFeatureFlagsAsync.mockReturnValueOnce(new Promise(() => {}))
    client.isFeatureEnabled.mockReturnValueOnce(undefined)
    const entry = signedOutEntry({ hasSignedInBefore: async () => false, client })
    await vi.advanceTimersByTimeAsync(2000)
    await expect(entry).resolves.toBe('/(auth)/login')
    vi.useRealTimers()
  })
})
