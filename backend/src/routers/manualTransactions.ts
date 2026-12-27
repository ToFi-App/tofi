import { z } from 'zod'
import { protectedProcedure, router } from '../trpc/trpc.js'
import { manualTransactionRepository } from '../repositories/manualTransactionRepository.js'
import { notFoundError } from '../trpc/errors.js'
import { assertOwnedRefs } from '../lib/ownership/assertOwnedRefs.js'

const amountSchema = z.string().regex(/^\d+(\.\d{1,2})?$/, 'Amount must be a positive decimal')

export const manualTransactionsRouter = router({
  list: protectedProcedure.query(({ ctx }) => manualTransactionRepository.list(ctx.jwt)),

  create: protectedProcedure
    .input(
      z.object({
        // The app picks the id, so sending a transaction again after a lost answer can't add it twice.
        // Older versions leave it out.
        id: z.string().uuid().optional(),
        amount: amountSchema,
        type: z.enum(['expense', 'income']),
        categoryId: z.string().uuid().nullable(),
        subcategoryId: z.string().uuid().nullable(),
        date: z.string(),
        note: z.string().nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertOwnedRefs(ctx.jwt, { categoryId: input.categoryId, subcategoryId: input.subcategoryId })
      return manualTransactionRepository.create(ctx.jwt, ctx.userId, input)
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        amount: amountSchema.optional(),
        type: z.enum(['expense', 'income']).optional(),
        categoryId: z.string().uuid().nullable().optional(),
        subcategoryId: z.string().uuid().nullable().optional(),
        date: z.string().optional(),
        note: z.string().nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...patch } = input
      await assertOwnedRefs(ctx.jwt, { categoryId: patch.categoryId, subcategoryId: patch.subcategoryId })
      const saved = await manualTransactionRepository.update(ctx.jwt, id, patch)
      // Told apart from a passing failure, or the app would keep retrying an edit it made offline.
      if (!saved) throw notFoundError('This transaction was deleted.')
      return saved
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(({ ctx, input }) => manualTransactionRepository.delete(ctx.jwt, input.id)),
})
