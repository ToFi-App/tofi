import { TRPCClientError, type TRPCLink } from '@trpc/client'
import { observable } from '@trpc/server/observable'
import type { AppRouter } from '@/types/backend'

/** Creates whose id the app picks (newId), so the row is on screen and usable before it is saved. */
const CREATES = new Set(['categories.create', 'transactionGroups.create', 'manualTransactions.create'])

/**
 * Holds back any call that names a row still being created until the server has it. Otherwise putting
 * a transaction in a category made a second ago could get there first and be refused.
 */
export function newRowsLink(): TRPCLink<AppRouter> {
  return () => {
    const unsaved = new Map<string, Promise<void>>()

    return ({ op, next }) =>
      observable((observer) => {
        const createdId = CREATES.has(op.path) ? (op.input as { id?: string }).id : undefined
        let active = true
        let unsubscribe = () => {}
        let settle = (_error?: Error) => {}

        if (createdId) {
          const saved = new Promise<void>((resolve, reject) => {
            settle = (error) => {
              if (unsaved.get(createdId) === saved) unsaved.delete(createdId)
              if (error) reject(error)
              else resolve()
            }
          })
          // Usually nothing is waiting on it, and the create reports its own failure.
          saved.catch(() => {})
          unsaved.set(createdId, saved)
        }

        const send = () => {
          if (!active) return
          unsubscribe = next(op).subscribe({
            next: (value) => observer.next(value),
            error: (error) => {
              settle(error)
              observer.error(error)
            },
            complete: () => {
              settle()
              observer.complete()
            },
          }).unsubscribe
        }

        const input = unsaved.size > 0 ? (JSON.stringify(op.input) ?? '') : ''
        const waitingFor = [...unsaved].filter(([id]) => id !== createdId && input.includes(id)).map(([, saved]) => saved)
        if (waitingFor.length === 0) send()
        else {
          Promise.all(waitingFor).then(send, () => {
            if (active) observer.error(TRPCClientError.from(new Error("Something new this uses hasn't been saved yet.")))
          })
        }

        return () => {
          active = false
          unsubscribe()
          // Does nothing once the create has been answered.
          settle(new Error('Cancelled'))
        }
      })
  }
}
