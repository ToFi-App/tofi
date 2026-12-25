import { fetch } from 'expo/fetch'
import { useCallback, useEffect, useRef, useState } from 'react'
import { resolveApiUrl } from '@/lib/api/client'
import { toRequestMessages, type ChatMessage } from '@/lib/assistant/messages'
import { createEventReader } from '@/lib/assistant/stream'
import { supabaseAuth } from '@/lib/supabase/auth'

const UNREACHABLE = "Couldn't reach the assistant. Check your connection and try again."
const CUT_OFF = 'The reply was cut off. Try again.'

/** An error whose message was written for the user, by the backend or here. */
class ReplyError extends Error {}

let nextId = 0
const newId = () => `m${nextId++}`

/**
 * One conversation with the assistant, kept in memory only: it's gone when the screen closes.
 *
 * expo/fetch rather than the global one, which on iOS hands over a response only once it's
 * complete, so nothing would draw until the whole reply had arrived.
 */
export function useAssistantChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isReplying, setIsReplying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef<AbortController | null>(null)
  const latest = useRef<ChatMessage[]>([])

  const update = useCallback((next: ChatMessage[]) => {
    latest.current = next
    setMessages(next)
  }, [])

  useEffect(() => () => inFlight.current?.abort(), [])

  const reply = useCallback(async () => {
    const controller = new AbortController()
    inFlight.current = controller
    const history = latest.current
    const id = newId()
    let content = ''
    setError(null)
    setIsReplying(true)
    update([...history, { id, role: 'assistant', content }])

    try {
      const { data } = await supabaseAuth.auth.getSession()
      const response = await fetch(`${resolveApiUrl()}/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
        body: JSON.stringify({ messages: toRequestMessages(history) }),
        signal: controller.signal,
      })
      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as { message?: string } | null
        throw new ReplyError(body?.message ?? UNREACHABLE)
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      const readEvents = createEventReader()
      let isDone = false
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        for (const event of readEvents(decoder.decode(value, { stream: true }))) {
          if (event.type === 'error') throw new ReplyError(event.message)
          if (event.type === 'done') isDone = true
          if (event.type === 'delta') content += event.text
        }
        if (!controller.signal.aborted) update([...history, { id, role: 'assistant', content }])
      }
      if (!isDone) throw new ReplyError(CUT_OFF)
    } catch (err) {
      if (controller.signal.aborted) return
      // A half-drawn reply is worth less than a clean retry, which replaces it.
      update(history)
      setError(err instanceof ReplyError ? err.message : UNREACHABLE)
    } finally {
      if (inFlight.current === controller) {
        inFlight.current = null
        setIsReplying(false)
      }
    }
  }, [update])

  const send = useCallback(
    (content: string, label?: string) => {
      if (inFlight.current || !content.trim()) return
      // After a failure the last message went unanswered. A new one takes its place, so the model
      // never sees two of the user's turns in a row.
      const answered = latest.current.at(-1)?.role === 'user' ? latest.current.slice(0, -1) : latest.current
      update([...answered, { id: newId(), role: 'user', content: content.trim(), label }])
      void reply()
    },
    [reply, update],
  )

  const retry = useCallback(() => {
    if (!inFlight.current && latest.current.at(-1)?.role === 'user') void reply()
  }, [reply])

  return { messages, isReplying, error, send, retry }
}
