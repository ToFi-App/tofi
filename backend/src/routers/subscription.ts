import { protectedProcedure, router } from '../trpc/trpc.js'
import { subscriptionService } from '../services/subscriptionService.js'

export const subscriptionRouter = router({
  get: protectedProcedure.query(({ ctx }) => subscriptionService.overview(ctx.userId, ctx.email)),

  /** For right after a purchase or restore, which the webhook may not have reported yet. */
  refresh: protectedProcedure.mutation(async ({ ctx }) => {
    await subscriptionService.refresh(ctx.userId)
    return subscriptionService.overview(ctx.userId, ctx.email)
  }),
})
