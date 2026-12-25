import type { ActionEvent } from '@openuidev/react-lang'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  /** What the model reads: the user's words, or the assistant's reply in OpenUI Lang. */
  content: string
  /** What the user sees for their own message, when that's shorter than what was sent. */
  label?: string
}

/** The backend takes 40 at most; older turns fall out of the model's view, not off the screen. */
const MAX_SENT = 30

/** The conversation as the backend wants it: recent turns, starting with one of the user's. */
export function toRequestMessages(messages: ChatMessage[]): { role: 'user' | 'assistant'; content: string }[] {
  const recent = messages.filter((m) => m.content.length > 0).slice(-MAX_SENT)
  const firstUser = recent.findIndex((m) => m.role === 'user')
  return recent.slice(Math.max(firstUser, 0)).map(({ role, content }) => ({ role, content }))
}

/** A tap in a reply, written out for the model: which button, plus whatever its form holds. */
export function toModelMessage(event: ActionEvent): string {
  const lines = [event.humanFriendlyMessage]
  const context = event.params?.context
  if (context != null) lines.push(`Context: ${typeof context === 'string' ? context : JSON.stringify(context)}`)
  const values = event.formName ? formValues(event.formState?.[event.formName]) : null
  if (values) lines.push(`Form values: ${JSON.stringify(values)}`)
  return lines.join('\n')
}

/** A form's state, `{ field: { value, componentType } }`, as plain `{ field: value }`. */
function formValues(form: unknown): Record<string, unknown> | null {
  if (typeof form !== 'object' || form === null) return null
  const entries = Object.entries(form).map(([name, field]) => [
    name,
    typeof field === 'object' && field !== null && 'value' in field ? (field as { value: unknown }).value : field,
  ])
  return entries.length > 0 ? Object.fromEntries(entries) : null
}
