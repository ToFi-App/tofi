import { z } from 'zod'
import { protectedProcedure, router } from '../trpc/trpc.js'
import { pushTokenRepository } from '../repositories/pushTokenRepository.js'

// The shape Expo hands the app from getExpoPushTokenAsync, e.g. ExponentPushToken[xxxxxxxx].
const expoPushToken = z.string().max(200).regex(/^Expo(nent)?PushToken\[.+\]$/)

export const notificationsRouter = router({
  // No user id in the input: the token is always saved for the caller, taken from the verified JWT.
  registerPushToken: protectedProcedure
    .input(z.object({ token: expoPushToken }))
    .mutation(({ ctx, input }) => pushTokenRepository.register(ctx.userId, input.token)),

  unregisterPushToken: protectedProcedure
    .input(z.object({ token: expoPushToken }))
    .mutation(({ ctx, input }) => pushTokenRepository.unregister(ctx.userId, input.token)),
})
