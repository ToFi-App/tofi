import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isFeatureEnabled } from './featureFlags.js'

const user = { userId: 'user-1', email: 'User@Example.com' }
const fetchMock = vi.fn()
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('POSTHOG_KEY', 'phc_test')
  vi.stubEnv('POSTHOG_HOST', '')
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('isFeatureEnabled', () => {
  it('asks PostHog about the signed-in user, by lowercased email', async () => {
    fetchMock.mockResolvedValue(answer({ flags: { 'new-thing': { enabled: true } } }))

    await expect(isFeatureEnabled('new-thing', user)).resolves.toBe(true)

    const [url, request] = fetchMock.mock.calls[0]
    expect(url).toBe('https://us.i.posthog.com/flags?v=2')
    expect(JSON.parse(request.body)).toEqual({
      api_key: 'phc_test',
      distinct_id: 'user-1',
      person_properties: { email: 'user@example.com' },
    })
  })

  it("uses the project's own region when one is set", async () => {
    vi.stubEnv('POSTHOG_HOST', 'https://eu.i.posthog.com')
    fetchMock.mockResolvedValue(answer({ flags: {} }))

    await isFeatureEnabled('new-thing', user)

    expect(fetchMock.mock.calls[0][0]).toBe('https://eu.i.posthog.com/flags?v=2')
  })

  it('is off when the flag is off, or PostHog has no such flag', async () => {
    fetchMock.mockResolvedValueOnce(answer({ flags: { 'new-thing': { enabled: false } } }))
    await expect(isFeatureEnabled('new-thing', user)).resolves.toBe(false)

    fetchMock.mockResolvedValueOnce(answer({ flags: {} }))
    await expect(isFeatureEnabled('new-thing', user)).resolves.toBe(false)
  })

  it('is off when PostHog fails or answers with nonsense', async () => {
    fetchMock.mockRejectedValueOnce(new Error('timeout'))
    await expect(isFeatureEnabled('new-thing', user)).resolves.toBe(false)

    fetchMock.mockResolvedValueOnce(answer({ flags: { 'new-thing': { enabled: true } } }, 500))
    await expect(isFeatureEnabled('new-thing', user)).resolves.toBe(false)

    fetchMock.mockResolvedValueOnce(new Response('<html>'))
    await expect(isFeatureEnabled('new-thing', user)).resolves.toBe(false)
  })

  it('is off without a project key, and sends nothing', async () => {
    vi.stubEnv('POSTHOG_KEY', '')

    await expect(isFeatureEnabled('new-thing', user)).resolves.toBe(false)

    expect(fetchMock).not.toHaveBeenCalled()
  })
})
