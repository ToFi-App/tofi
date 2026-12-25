/** One event of a reply, as backend/src/routes/assistantChat.ts sends it. */
export type AssistantEvent = { type: 'delta'; text: string } | { type: 'error'; message: string } | { type: 'done' }

/**
 * Turns the reply's raw text, which arrives split at arbitrary points, into whole events. Feed it
 * each piece as it lands; it holds back an unfinished event until the rest arrives.
 */
export function createEventReader(): (chunk: string) => AssistantEvent[] {
  let pending = ''
  return (chunk) => {
    pending += chunk
    const parts = pending.split('\n\n')
    pending = parts.pop() ?? ''
    return parts.filter((part) => part.startsWith('data: ')).map((part) => JSON.parse(part.slice(6)) as AssistantEvent)
  }
}
