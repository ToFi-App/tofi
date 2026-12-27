import { useMemo, useSyncExternalStore } from 'react'
import { withQueued, type Outbox, type Shown } from '@/lib/outbox/outboxStore'

/** The server's list as the user should see it: with their unsaved changes laid over it. */
export function useQueued<T extends object>(saved: T[] | undefined, outbox: Outbox<T>): Shown<T>[] | undefined {
  const queue = useSyncExternalStore(outbox.subscribe, outbox.getSnapshot)
  return useMemo(() => (saved ? withQueued(saved, queue, outbox.keyOf) : undefined), [saved, queue, outbox])
}
