import { TRPCClientError, type TRPCLink } from '@trpc/client'
import { observable } from '@trpc/server/observable'
import type { AppRouter } from '@/types/backend'
import type { DemoServer } from './server'

/**
 * Ends every tRPC call at the in-memory server instead of the network. Answers are copied, as a
 * response over the wire would be, so the app never holds the server's own rows.
 */
export function demoLink(server: DemoServer): TRPCLink<AppRouter> {
  return () =>
    ({ op }) =>
      observable((observer) => {
        let active = true
        void Promise.resolve()
          .then(() => {
            const [router, procedure] = op.path.split('.')
            const handler = server[router]?.[procedure]
            if (!handler) throw new Error(`Demo mode has no answer for ${op.path}. Add one in lib/demo/server.ts.`)
            const data = handler(op.input)
            return data === undefined ? undefined : JSON.parse(JSON.stringify(data))
          })
          .then(
            (data) => {
              if (!active) return
              observer.next({ result: { type: 'data', data } })
              observer.complete()
            },
            (error: Error) => {
              if (active) observer.error(TRPCClientError.from(error))
            },
          )
        return () => {
          active = false
        }
      })
}
