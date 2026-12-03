import { describe, expect, it, vi } from 'vitest'
import { checkPushReceipts, sendPushMessages, type PushMessage } from './expoPush.js'

const messages = (count: number): PushMessage[] =>
  Array.from({ length: count }, (_, i) => ({ to: `ExponentPushToken[t${i}]`, title: 'T', body: 'B', data: {} }))

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** Answers every send with an ok ticket per message, ids `r<index across all batches>`. */
function okSender() {
  let next = 0
  return vi.fn(async (_url: string, init: RequestInit) => {
    const batch = JSON.parse(init.body as string) as PushMessage[]
    return json({ data: batch.map(() => ({ status: 'ok', id: `r${next++}` })) })
  })
}

describe('sendPushMessages', () => {
  it('sends 250 messages as batches of 100, 100 and 50', async () => {
    const fetch = okSender()

    const outcome = await sendPushMessages(messages(250), { fetch: fetch as unknown as typeof globalThis.fetch })

    expect(fetch.mock.calls.map(([, init]) => JSON.parse(init.body as string).length)).toEqual([100, 100, 50])
    expect(outcome.receipts.size).toBe(250)
    expect(outcome.receipts.get('r0')).toBe('ExponentPushToken[t0]')
    expect(outcome.receipts.get('r249')).toBe('ExponentPushToken[t249]')
    expect(outcome.failed).toBe(0)
  })

  it('collects DeviceNotRegistered tickets as dead tokens and counts other errors as failed', async () => {
    const fetch = vi.fn(async () =>
      json({
        data: [
          { status: 'ok', id: 'r0' },
          { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
          { status: 'error', message: 'too big', details: { error: 'MessageTooBig' } },
        ],
      }),
    )

    const outcome = await sendPushMessages(messages(3), { fetch: fetch as unknown as typeof globalThis.fetch })

    expect(outcome.deadTokens).toEqual(['ExponentPushToken[t1]'])
    expect(outcome.failed).toBe(1)
    expect([...outcome.receipts.keys()]).toEqual(['r0'])
  })

  // One bad batch must not cost every phone after it its notification.
  it('keeps sending after a batch fails', async () => {
    const ok = okSender()
    let call = 0
    const fetch = vi.fn(async (url: string, init: RequestInit) => {
      call++
      if (call === 2) return json({ errors: [{ message: 'boom' }] }, 500)
      if (call === 3) throw new Error('network down')
      return ok(url, init)
    })

    const outcome = await sendPushMessages(messages(350), { fetch: fetch as unknown as typeof globalThis.fetch })

    expect(fetch).toHaveBeenCalledTimes(4)
    expect(outcome.failed).toBe(200)
    expect(outcome.receipts.size).toBe(150)
  })

  it('sends the access token as a bearer header only when given', async () => {
    const fetch = okSender()
    const asFetch = fetch as unknown as typeof globalThis.fetch

    await sendPushMessages(messages(1), { fetch: asFetch })
    await sendPushMessages(messages(1), { fetch: asFetch, accessToken: 'secret' })

    const headers = fetch.mock.calls.map(([, init]) => init.headers as Record<string, string>)
    expect(headers[0].Authorization).toBeUndefined()
    expect(headers[1].Authorization).toBe('Bearer secret')
  })
})

describe('checkPushReceipts', () => {
  it('asks for at most 1000 ids per request and returns DeviceNotRegistered tokens', async () => {
    const receipts = new Map(Array.from({ length: 1500 }, (_, i) => [`r${i}`, `ExponentPushToken[t${i}]`]))
    const fetch = vi.fn(async (_url: string, init: RequestInit) => {
      const { ids } = JSON.parse(init.body as string) as { ids: string[] }
      const data: Record<string, unknown> = {}
      for (const id of ids) {
        if (id === 'r1200') data[id] = { status: 'error', details: { error: 'DeviceNotRegistered' } }
        else if (id === 'r7') data[id] = { status: 'error', details: { error: 'MessageRateExceeded' } }
        else if (id !== 'r3') data[id] = { status: 'ok' } // r3: not ready yet, so absent
      }
      return json({ data })
    })

    const outcome = await checkPushReceipts(receipts, { fetch: fetch as unknown as typeof globalThis.fetch })

    expect(fetch.mock.calls.map(([, init]) => JSON.parse(init.body as string).ids.length)).toEqual([1000, 500])
    expect(outcome.deadTokens).toEqual(['ExponentPushToken[t1200]'])
    expect(outcome.failed).toBe(1)
  })
})
