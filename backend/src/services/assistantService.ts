import { generateSystemPrompt, type LibrarySpec } from '@openuidev/lang-core'
import OpenAI, { APIError } from 'openai'
import librarySpec from '../lib/assistant/library.spec.json' with { type: 'json' }

export interface AssistantMessage {
  role: 'user' | 'assistant'
  content: string
}

/** Used when OPENUI_MODEL is unset, so a deployment needs only the key. */
const DEFAULT_MODEL = 'google/gemini-4-hydrogen-free'

/**
 * The model answers in OpenUI Lang, using only the components in library.spec.json. That file is
 * generated from the app's own library (`npm run generate:assistant` in frontend/), never edited.
 */
const SYSTEM_PROMPT = generateSystemPrompt({
  library: librarySpec as unknown as LibrarySpec,
  instructions: [
    "You are the assistant inside ToFi, a personal budgeting app for iPhone. You're a general assistant: help with whatever the user asks.",
    "You can't see the user's accounts, balances, transactions or budgets, and you can't change anything in the app. If they ask about their own money, say so and offer to work from figures they type in. Never invent figures for them.",
  ].join('\n'),
})

/** A refusal or failure whose message is fit to show the user as it is. */
export class AssistantError extends Error {
  constructor(
    message: string,
    readonly kind: string,
    readonly status?: number,
  ) {
    super(message)
  }
}

let client: OpenAI | undefined

function gateway(): OpenAI {
  client ??= new OpenAI({
    apiKey: process.env.THESYS_API_KEY,
    baseURL: 'https://api.thesys.dev/v1',
    // Gateway's refusals (a spent quota, a bad key) don't clear on a retry; a server error might.
    maxRetries: 1,
    timeout: 120_000,
  })
  return client
}

/** The reply's text, piece by piece as the model writes it. Throws AssistantError on a refusal. */
export async function* streamAssistantReply(messages: AssistantMessage[], signal: AbortSignal): AsyncGenerator<string> {
  try {
    const stream = await gateway().chat.completions.create(
      {
        model: process.env.OPENUI_MODEL || DEFAULT_MODEL,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
        stream: true,
      },
      { signal },
    )
    let hasText = false
    for await (const chunk of stream) {
      const choice = chunk.choices[0]
      if (choice?.delta?.content) {
        hasText = true
        yield choice.delta.content
      }
      if (choice?.finish_reason === 'length') throw new AssistantError('That reply was too long and got cut off.', 'length')
    }
    if (!hasText) throw new AssistantError('The assistant sent an empty reply. Try again.', 'empty')
  } catch (error) {
    if (!(error instanceof APIError) || signal.aborted) throw error
    // Gateway's message says which limit was hit and when it resets. The SDK's own `message` puts
    // the status code in front of it, so prefer the original.
    const detail = error.error as { message?: unknown } | undefined
    const message = typeof detail?.message === 'string' ? detail.message : 'The assistant could not be reached. Try again.'
    throw new AssistantError(message, error.type ?? 'api_error', error.status)
  }
}
