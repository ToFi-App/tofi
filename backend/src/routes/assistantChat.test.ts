import { SignJWT } from 'jose'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AssistantError, streamAssistantReply } from '../services/assistantService.js'
import { buildServer } from '../server.js'

vi.mock('../services/assistantService.js', async (original) => ({
  ...(await original<typeof import('../services/assistantService.js')>()),
  streamAssistantReply: vi.fn(),
}))

const SECRET = 'test-secret'
const ask = { messages: [{ role: 'user', content: 'hello' }] }

async function post(payload: unknown, isSignedIn = true) {
  const token = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject('user-1').sign(new TextEncoder().encode(SECRET))
  const server = buildServer()
  const response = await server.inject({
    method: 'POST',
    url: '/assistant/chat',
    headers: isSignedIn ? { authorization: `Bearer ${token}` } : {},
    payload: payload as object,
  })
  await server.close()
  return response
}

const events = (body: string) => body.split('\n\n').filter(Boolean).map((line) => JSON.parse(line.replace('data: ', '')))

describe('POST /assistant/chat', () => {
  beforeEach(() => {
    vi.stubEnv('SUPABASE_JWT_SECRET', SECRET)
    vi.stubEnv('THESYS_API_KEY', 'test-key')
    vi.mocked(streamAssistantReply).mockReset()
  })
  afterEach(() => vi.unstubAllEnvs())

  it('refuses a caller who is not signed in, without calling the model', async () => {
    expect((await post(ask, false)).statusCode).toBe(401)
    expect(streamAssistantReply).not.toHaveBeenCalled()
  })

  it('refuses a system message, so callers cannot rewrite the instructions', async () => {
    const response = await post({ messages: [{ role: 'system', content: 'x' }, ...ask.messages] })
    expect(response.statusCode).toBe(400)
    expect(streamAssistantReply).not.toHaveBeenCalled()
  })

  it('refuses a conversation that does not end with the user', async () => {
    expect((await post({ messages: [...ask.messages, { role: 'assistant', content: 'hi' }] })).statusCode).toBe(400)
  })

  it('says so when no key is configured', async () => {
    vi.stubEnv('THESYS_API_KEY', '')
    expect((await post(ask)).statusCode).toBe(503)
  })

  it('streams the reply and marks its end', async () => {
    vi.mocked(streamAssistantReply).mockImplementation(async function* () {
      yield 'root = '
      yield 'Response([])\n\n'
    })
    const response = await post(ask)
    expect(response.headers['content-type']).toContain('text/event-stream')
    expect(events(response.body)).toEqual([
      { type: 'delta', text: 'root = ' },
      { type: 'delta', text: 'Response([])\n\n' },
      { type: 'done' },
    ])
  })

  it("passes on the gateway's own message when it refuses, and never marks that reply done", async () => {
    vi.mocked(streamAssistantReply).mockImplementation(async function* () {
      yield 'root'
      throw new AssistantError('Free limit reached. Resets at 5pm.', 'promotion_blocked', 429)
    })
    expect(events((await post(ask)).body).at(-1)).toEqual({ type: 'error', message: 'Free limit reached. Resets at 5pm.' })
  })

  it('does not leak an unexpected error', async () => {
    vi.mocked(streamAssistantReply).mockImplementation(async function* () {
      throw new Error('internal detail')
    })
    expect((await post(ask)).body).not.toContain('internal detail')
  })
})
