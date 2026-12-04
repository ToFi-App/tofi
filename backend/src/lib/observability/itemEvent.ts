import { runAfterResponse } from './afterResponse.js'
import { sendToAxiom } from './axiom.js'

/** Which item an event is about. Ids and the institution's name; nothing about the user's money. */
export interface ItemContext {
  userId: string
  itemId: string
  institutionName: string
}

export function baseEvent(diagnostic: string, msg: string, item: ItemContext, level: 'warn' | 'info' = 'warn') {
  return {
    _time: new Date().toISOString(),
    level,
    service: 'tofi-backend',
    env: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'development',
    msg,
    diagnostic,
    userId: item.userId,
    itemId: item.itemId,
    institutionName: item.institutionName,
  }
}

/** stdout for live tail; Axiom for the copy that outlasts Vercel's hour of logs. Never throws. */
export function emit(events: object[]): Promise<void> {
  if (events.length === 0) return Promise.resolve()
  try {
    for (const event of events) console.warn(JSON.stringify(event))
    return runAfterResponse(sendToAxiom(events)).catch(() => {})
  } catch {
    return Promise.resolve()
  }
}
