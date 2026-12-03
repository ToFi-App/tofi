/**
 * Sending push notifications through Expo's push service, which forwards them to Apple (APNs)
 * with ToFi's push key held in EAS. Every phone is addressed by the Expo push token it registered
 * (push_tokens).
 *
 * Two steps, as Expo's API has them. Sending returns a ticket per message: an id when Expo
 * accepted it, or an error. A few minutes later the ids can be traded for receipts, which say
 * whether Apple took it. Either step can report DeviceNotRegistered, meaning the app is gone from
 * that phone; the caller deletes those tokens so later sends stop paying for them.
 */

const SEND_URL = 'https://exp.host/--/api/v2/push/send'
const RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts'
/** Expo's limits per request. */
const SEND_CHUNK = 100
const RECEIPT_CHUNK = 1000

export interface PushMessage {
  to: string
  title: string
  body: string
  data: Record<string, unknown>
  badge?: number
  sound?: 'default'
}

export interface SendOutcome {
  /** Receipt id → the token it was sent to, for checkPushReceipts. */
  receipts: Map<string, string>
  /** Tokens Expo rejected as DeviceNotRegistered on the ticket itself. */
  deadTokens: string[]
  /** Messages that got no ticket: failed batch, or a ticket error other than DeviceNotRegistered. */
  failed: number
}

export interface PushDeps {
  fetch?: typeof fetch
  /** Only needed if "enhanced security for push notifications" is turned on for the Expo project. */
  accessToken?: string
}

type Ticket = { status: 'ok'; id: string } | { status: 'error'; message?: string; details?: { error?: string } }
type Receipt = { status: 'ok' } | { status: 'error'; message?: string; details?: { error?: string } }

const isDeviceGone = (result: { details?: { error?: string } }) => result.details?.error === 'DeviceNotRegistered'

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

/** POSTs JSON to Expo and returns its `data`, or null when the request as a whole failed. */
async function post<T>(url: string, body: unknown, deps: PushDeps): Promise<T | null> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' }
  if (deps.accessToken) headers.Authorization = `Bearer ${deps.accessToken}`
  try {
    const response = await (deps.fetch ?? fetch)(url, { method: 'POST', headers, body: JSON.stringify(body) })
    if (!response.ok) return null
    const parsed = (await response.json()) as { data?: T }
    return parsed.data ?? null
  } catch {
    return null
  }
}

/**
 * Sends every message, a batch at a time. A batch that fails is counted and skipped rather than
 * stopping the run: on a send to every phone, one bad request shouldn't cost the rest theirs.
 * No retries — rerunning the send would notify the phones that did get it a second time.
 */
export async function sendPushMessages(messages: PushMessage[], deps: PushDeps = {}): Promise<SendOutcome> {
  const outcome: SendOutcome = { receipts: new Map(), deadTokens: [], failed: 0 }
  for (const batch of chunks(messages, SEND_CHUNK)) {
    const tickets = await post<Ticket[]>(SEND_URL, batch, deps)
    // Tickets come back in the order the messages were sent, which is the only way to tell
    // which phone each one is about.
    batch.forEach((message, i) => {
      const ticket = tickets?.[i]
      if (ticket?.status === 'ok') outcome.receipts.set(ticket.id, message.to)
      else if (ticket && isDeviceGone(ticket)) outcome.deadTokens.push(message.to)
      else outcome.failed++
    })
  }
  return outcome
}

/**
 * Trades receipt ids for receipts. An id Expo doesn't answer for yet is neither dead nor failed —
 * it just isn't ready — so only explicit errors are counted.
 */
export async function checkPushReceipts(
  receipts: Map<string, string>,
  deps: PushDeps = {},
): Promise<{ deadTokens: string[]; failed: number }> {
  const result = { deadTokens: [] as string[], failed: 0 }
  for (const ids of chunks([...receipts.keys()], RECEIPT_CHUNK)) {
    const answered = await post<Record<string, Receipt>>(RECEIPTS_URL, { ids }, deps)
    if (!answered) {
      result.failed += ids.length
      continue
    }
    for (const id of ids) {
      const receipt = answered[id]
      if (!receipt || receipt.status === 'ok') continue
      if (isDeviceGone(receipt)) result.deadTokens.push(receipts.get(id)!)
      else result.failed++
    }
  }
  return result
}
