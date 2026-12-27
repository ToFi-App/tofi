import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const handleEvent = vi.fn()
vi.mock('./services/subscriptionService.js', async (original) => ({ ...(await original<object>()), subscriptionService: { handleEvent } }))
const run = vi.fn()
vi.mock('./services/connectionCleanupService.js', () => ({ connectionCleanupService: { run } }))

const { buildServer } = await import('./server.js')

const event = { type: 'RENEWAL', app_user_id: 'user-1' }
async function call(options: { method: 'GET' | 'POST'; url: string; authorization?: string; payload?: object }) {
  const server = buildServer()
  const { authorization, ...rest } = options
  const response = await server.inject({ ...rest, headers: authorization ? { authorization } : {} })
  await server.close()
  return response
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('REVENUECAT_WEBHOOK_SECRET', 'hook-secret')
  vi.stubEnv('CRON_SECRET', 'cron-secret')
  run.mockResolvedValue({ removing: false, users: 0, connections: 0, renewed: 0, failed: 0 })
})
afterEach(() => vi.unstubAllEnvs())

describe('POST /webhooks/revenuecat', () => {
  const post = (authorization?: string, payload: object = { api_version: '1.0', event }) =>
    call({ method: 'POST', url: '/webhooks/revenuecat', authorization, payload })

  it('handles an event sent with the secret', async () => {
    expect((await post('Bearer hook-secret')).statusCode).toBe(200)
    expect(handleEvent).toHaveBeenCalledWith(event)
  })

  it('refuses a missing or wrong secret, and everyone when none is set', async () => {
    expect((await post()).statusCode).toBe(401)
    expect((await post('Bearer nope')).statusCode).toBe(401)
    vi.stubEnv('REVENUECAT_WEBHOOK_SECRET', '')
    expect((await post('Bearer ')).statusCode).toBe(401)
    expect(handleEvent).not.toHaveBeenCalled()
  })

  it('refuses a body that is not an event', async () => {
    expect((await post('Bearer hook-secret', {})).statusCode).toBe(400)
  })

  // RevenueCat only sends an event again when the answer isn't a 200.
  it('answers with a failure when the event could not be handled', async () => {
    handleEvent.mockRejectedValue(new Error('RevenueCat down'))
    expect((await post('Bearer hook-secret')).statusCode).toBe(500)
  })
})

describe('GET /cron/remove-ended-connections', () => {
  const get = (authorization?: string) => call({ method: 'GET', url: '/cron/remove-ended-connections', authorization })

  it('needs the cron secret', async () => {
    expect((await get()).statusCode).toBe(401)
    expect(run).not.toHaveBeenCalled()
  })

  it('only reports until removing is turned on', async () => {
    expect((await get('Bearer cron-secret')).statusCode).toBe(200)
    expect(run).toHaveBeenLastCalledWith({ remove: false })
    vi.stubEnv('REMOVE_ENDED_CONNECTIONS', 'true')
    await get('Bearer cron-secret')
    expect(run).toHaveBeenLastCalledWith({ remove: true })
  })

  it('shows as failed in Vercel when something could not be removed', async () => {
    run.mockResolvedValue({ removing: true, users: 1, connections: 0, renewed: 0, failed: 1 })
    expect((await get('Bearer cron-secret')).statusCode).toBe(500)
  })
})
