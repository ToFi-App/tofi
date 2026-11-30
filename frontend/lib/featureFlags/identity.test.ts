import { describe, expect, it, vi } from 'vitest'
import { syncFlagIdentity, type FlagIdentityClient } from './identity'

function fakeClient(): FlagIdentityClient & { [K in keyof FlagIdentityClient]: ReturnType<typeof vi.fn> } {
  return { identify: vi.fn(), setPersonPropertiesForFlags: vi.fn(), reset: vi.fn() }
}

const session = (id: string, email: string | null = `${id}@Example.com`) => ({ user: { id, email } })

describe('syncFlagIdentity', () => {
  it('identifies a signed-in user by id, with their lowercased email for flag targeting', () => {
    const client = fakeClient()
    expect(syncFlagIdentity(client, undefined, session('u1'))).toBe('u1')
    expect(client.identify).toHaveBeenCalledWith('u1', { email: 'u1@example.com' })
    expect(client.setPersonPropertiesForFlags).toHaveBeenCalledWith({ email: 'u1@example.com' })
    expect(client.reset).not.toHaveBeenCalled()
  })

  it('does nothing when the same user comes round again, as on a token refresh', () => {
    const client = fakeClient()
    expect(syncFlagIdentity(client, 'u1', session('u1'))).toBe('u1')
    expect(client.identify).not.toHaveBeenCalled()
    expect(client.reset).not.toHaveBeenCalled()
  })

  it('resets on sign-out', () => {
    const client = fakeClient()
    expect(syncFlagIdentity(client, 'u1', null)).toBeNull()
    expect(client.reset).toHaveBeenCalledTimes(1)
  })

  it('does not reset when the app starts signed out', () => {
    const client = fakeClient()
    expect(syncFlagIdentity(client, undefined, null)).toBeNull()
    expect(client.reset).not.toHaveBeenCalled()
  })

  it('resets before identifying a different user', () => {
    const client = fakeClient()
    syncFlagIdentity(client, 'u1', session('u2'))
    expect(client.reset).toHaveBeenCalledTimes(1)
    expect(client.identify).toHaveBeenCalledWith('u2', { email: 'u2@example.com' })
  })

  it('identifies without flag properties when the account has no email', () => {
    const client = fakeClient()
    syncFlagIdentity(client, undefined, session('u1', null))
    expect(client.identify).toHaveBeenCalledWith('u1', {})
    expect(client.setPersonPropertiesForFlags).not.toHaveBeenCalled()
  })
})
