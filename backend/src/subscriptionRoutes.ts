import { createHash, timingSafeEqual } from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { connectionCleanupService } from './services/connectionCleanupService.js'
import { revenueCatEventSchema, subscriptionService } from './services/subscriptionService.js'

const sha256 = (value: string) => createHash('sha256').update(value).digest()

/** Whether the caller sent `Bearer <secret>`. Never true while the secret isn't set. */
function hasSecret(request: FastifyRequest, secret: string | undefined): boolean {
  if (!secret) return false
  return timingSafeEqual(sha256(request.headers.authorization ?? ''), sha256(`Bearer ${secret}`))
}

/** The routes other services call: RevenueCat when a subscription changes, and Vercel once a day. */
export function registerSubscriptionRoutes(server: FastifyInstance): void {
  server.post('/webhooks/revenuecat', async (request, reply) => {
    if (!hasSecret(request, process.env.REVENUECAT_WEBHOOK_SECRET)) return reply.code(401).send()
    const body = z.object({ event: revenueCatEventSchema }).safeParse(request.body)
    if (!body.success) return reply.code(400).send()
    // A failure answers 500, which is what makes RevenueCat send the event again.
    await subscriptionService.handleEvent(body.data.event)
    return { ok: true }
  })

  // Removes nothing until REMOVE_ENDED_CONNECTIONS is "true", so its counts can be checked first.
  server.get('/cron/remove-ended-connections', async (request, reply) => {
    if (!hasSecret(request, process.env.CRON_SECRET)) return reply.code(401).send()
    const report = await connectionCleanupService.run({ remove: process.env.REMOVE_ENDED_CONNECTIONS === 'true' })
    request.log.info({ report }, 'ended connections')
    return reply.code(report.failed > 0 ? 500 : 200).send(report)
  })
}
