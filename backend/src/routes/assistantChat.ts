import { Readable } from 'node:stream'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { verifyJwt } from '../middleware/requireAuth.js'
import { AssistantError, streamAssistantReply } from '../services/assistantService.js'

/**
 * The assistant's chat. A plain route rather than a tRPC procedure because the reply streams, and
 * the app's tRPC client batches requests and waits for whole responses.
 *
 * Nothing said here is stored, and message text is never logged.
 */

const bodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(20_000) }))
    .min(1)
    .max(40)
    .refine((messages) => messages[messages.length - 1]?.role === 'user', 'The last message must be from the user'),
})

/** One line of the reply's event stream. A stream that ends without `done` was cut off. */
export type AssistantEvent = { type: 'delta'; text: string } | { type: 'error'; message: string } | { type: 'done' }

const encode = (event: AssistantEvent) => `data: ${JSON.stringify(event)}\n\n`

export async function assistantChatRoutes(server: FastifyInstance) {
  server.post(
    '/assistant/chat',
    // Well under the server-wide limit: every call here spends the shared model quota.
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } }, bodyLimit: 512 * 1024 },
    async (request, reply) => {
      const header = request.headers.authorization
      const token = header?.startsWith('Bearer ') ? header.slice(7) : null
      const user = token ? await verifyJwt(token).catch(() => null) : null
      if (!user) return reply.code(401).send({ message: 'Sign in to use the assistant.' })

      const body = bodySchema.safeParse(request.body)
      if (!body.success) return reply.code(400).send({ message: 'That message could not be sent.' })

      if (!process.env.THESYS_API_KEY) {
        request.log.error('assistant: THESYS_API_KEY is not set')
        return reply.code(503).send({ message: "The assistant isn't set up on this server yet." })
      }

      // Leaving the screen closes the connection; stop paying for a reply nobody will read.
      const abort = new AbortController()
      reply.raw.on('close', () => abort.abort())

      async function* events() {
        try {
          for await (const text of streamAssistantReply(body.data!.messages, abort.signal)) {
            yield encode({ type: 'delta', text })
          }
          yield encode({ type: 'done' })
        } catch (error) {
          if (abort.signal.aborted) return
          const known = error instanceof AssistantError
          request.log.error(
            { kind: known ? error.kind : 'unexpected', status: known ? error.status : undefined, err: known ? undefined : error },
            'assistant reply failed',
          )
          yield encode({ type: 'error', message: known ? error.message : 'The assistant stopped unexpectedly. Try again.' })
        }
      }

      return reply
        .header('Content-Type', 'text/event-stream; charset=utf-8')
        .header('Cache-Control', 'no-cache, no-transform')
        .send(Readable.from(events()))
    },
  )
}
