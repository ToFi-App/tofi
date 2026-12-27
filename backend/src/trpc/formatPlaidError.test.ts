import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { getErrorShape } from '@trpc/server/shared'
import { REDACTED_MESSAGE } from './errorLogging.js'
import { protectedProcedure, router } from './trpc.js'

async function shapeOf(thrown: unknown) {
  const testRouter = router({
    fails: protectedProcedure.input(z.void()).query(() => {
      throw thrown
    }),
  })
  const error = await testRouter.createCaller({ userId: 'u', email: null, jwt: 'j' }).fails().catch((e) => e)
  return getErrorShape({ config: testRouter._def._config, error, type: 'query', path: 'fails', input: undefined, ctx: undefined })
}

describe('a rejected Plaid call', () => {
  it("carries Plaid's error code to the app while its text stays redacted", async () => {
    const shape = await shapeOf(
      Object.assign(new Error('Request failed with status code 400'), {
        response: { data: { error_type: 'ITEM_ERROR', error_code: 'PRODUCT_NOT_READY', error_message: 'internal detail' } },
      }),
    )
    expect(shape.data).toMatchObject({ code: 'INTERNAL_SERVER_ERROR', plaidErrorCode: 'PRODUCT_NOT_READY' })
    expect(shape.message).toBe(REDACTED_MESSAGE)
    expect(JSON.stringify(shape.data)).not.toContain('internal detail')
  })

  it('adds nothing to any other failure', async () => {
    expect((await shapeOf(new Error('db down'))).data).not.toHaveProperty('plaidErrorCode')
  })
})
