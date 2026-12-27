import type { ManualTransaction, TransactionOverride } from '@/types/domain'

/**
 * Changes made on this phone that the server doesn't have yet.
 *
 * Every new, edited or deleted row goes in here first and leaves only once the server has it, so
 * nothing done with no connection, or just before the app is closed, is lost. The queue is saved on the
 * phone and belongs to one user.
 *
 * It holds whole rows, one entry each, not a list of edits. Editing a row twice sends it once, and if
 * another device changed the same row, the last one to reach the server wins.
 */
export interface Queued<T> {
  input: T
  /** The server has this row and only the change is new, so if it says no the row goes back to how it was. */
  isSaved?: boolean
  /**
   * `sending` until a first try fails, then `waiting` for the connection to come back. `refused`: the
   * server got a new row and said no, so sending it again unchanged is pointless and only an edit will help.
   */
  state: 'sending' | 'waiting' | 'refused'
  /** Sent at least once, so the server may have it even though no answer came. */
  attempted: boolean
  /** Changed since it was first sent: the server may be holding the older version. */
  edited: boolean
  deleted: boolean
}

/** How the queue reaches the server and the rest of the app. */
export interface OutboxConnection<T> {
  /** Sending the same id again must return the row already saved, not make a second one. */
  create(input: T): Promise<T>
  /** Must fail with a 404, not wait, for a row that is gone. */
  update(input: T): Promise<T>
  delete(input: T): Promise<unknown>
  /** Called just before the row leaves the queue, so it is never missing from the screen. */
  onSaved(row: T): void
  onDeleted(input: T): void
  onRefused(error: Error, entry: Queued<T>): void
}

interface OutboxStorage {
  getString(key: string): string | undefined
  set(key: string, value: string): void
  delete(key: string): void
}

/**
 * Whether the server read the request and said no, as opposed to not getting it, or not being able to
 * answer just now. An expired sign-in and the rate limit both pass on their own.
 */
function isRefusal(error: unknown): boolean {
  const status = (error as { data?: { httpStatus?: number } | null })?.data?.httpStatus
  return status !== undefined && status >= 400 && status < 500 && ![401, 408, 429].includes(status)
}

/** No answer from the server at all, so nothing else will get through either. */
function isUnreachable(error: unknown): boolean {
  return !(error as { data?: unknown })?.data
}

interface OutboxOptions<T> {
  /** Where this queue is saved. */
  storageKey: string
  /** Tells its rows apart. */
  keyOf(input: T): string
  /** True while the row uses another new one the server doesn't have yet, and so would be refused. */
  waitsFor?(input: T): boolean
  /** A new row the server refuses stays, marked as not saved, for the user to fix. Otherwise it goes. */
  keepsRefused?: boolean
}

export function createOutbox<T>(storage: OutboxStorage, { storageKey, keyOf, waitsFor, keepsRefused }: OutboxOptions<T>) {
  let userId: string | null = null
  let queue: readonly Queued<T>[] = []
  let connection: OutboxConnection<T> | null = null
  let requestSend = () => {}
  const listeners = new Set<() => void>()

  function setQueue(next: readonly Queued<T>[]) {
    queue = next
    if (next.length === 0) storage.delete(storageKey)
    else storage.set(storageKey, JSON.stringify({ userId, queue: next }))
    listeners.forEach((listener) => listener())
  }
  const find = (key: string) => queue.find((entry) => keyOf(entry.input) === key)
  const change = (key: string, changes: Partial<Queued<T>>) =>
    setQueue(queue.map((entry) => (keyOf(entry.input) === key ? { ...entry, ...changes } : entry)))
  const drop = (key: string) => setQueue(queue.filter((entry) => keyOf(entry.input) !== key))

  /** Sends one row. Resolves false when the server can't be reached. */
  async function send(key: string, to: OutboxConnection<T>, isCurrent: () => boolean): Promise<boolean> {
    // Round again whenever the user changed it while it was being sent.
    for (;;) {
      const entry = find(key)
      if (!entry || (entry.state === 'refused' && !entry.deleted)) return true
      const { input } = entry
      try {
        if (entry.deleted) {
          await to.delete(input)
          if (!isCurrent()) return true
          to.onDeleted(input)
          // Put back while it was being deleted.
          if (!find(key)?.deleted) continue
          drop(key)
          return true
        }
        change(key, { attempted: true })
        let saved = entry.isSaved ? await to.update(input) : await to.create(input)
        if (!isCurrent()) return true
        // An earlier try may have saved the older version, which is then what `create` returned.
        if (entry.edited && !entry.isSaved) {
          saved = await to.update(input)
          if (!isCurrent()) return true
        }
        const now = find(key)
        if (now?.input !== input || now.deleted) continue
        to.onSaved(saved)
        drop(key)
        return true
      } catch (error) {
        if (!isCurrent()) return true
        const now = find(key)
        if (isRefusal(error) && now) {
          if (now.input !== input || now.deleted !== entry.deleted) continue
          if (keepsRefused && !now.isSaved && !now.deleted) change(key, { state: 'refused' })
          else drop(key)
          to.onRefused(error as Error, now)
          return true
        }
        change(key, { state: 'waiting' })
        return !isUnreachable(error)
      }
    }
  }

  /** Nothing is on its way any more: what is left has to wait. */
  function hold() {
    if (queue.some((entry) => entry.state === 'sending')) {
      setQueue(queue.map((entry) => (entry.state === 'sending' ? { ...entry, state: 'waiting' } : entry)))
    }
  }

  /**
   * Tries to send everything once, oldest first. Resolves false when the server can't be reached. Never
   * rejects. Call it through sendInOrder, which stops two runs overlapping.
   */
  async function sendAll(): Promise<boolean> {
    const to = connection
    const owner = userId
    if (!to || !owner) return true
    const isCurrent = () => userId === owner
    for (const { input } of queue) {
      const current = find(keyOf(input))
      if (current && !current.deleted && waitsFor?.(current.input)) {
        if (current.state === 'sending') change(keyOf(input), { state: 'waiting' })
        continue
      }
      const reached = await send(keyOf(input), to, isCurrent)
      if (!isCurrent()) return true
      if (!reached) {
        hold()
        return false
      }
    }
    return true
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot: () => queue,
    keyOf,
    sendAll,
    hold,
    /** Who to ask to send when something is queued (sendInOrder). */
    onQueued(send: () => void) {
      requestSend = send
    },
    /** Whether this is a new row the server doesn't have. */
    isNew(key: string): boolean {
      const entry = find(key)
      return entry !== undefined && !entry.isSaved && !entry.deleted
    },

    /** Loads this user's queue. One left by someone else is thrown away, never shown or sent. */
    open(nextUserId: string, nextConnection: OutboxConnection<T>) {
      connection = nextConnection
      if (userId === nextUserId) return
      userId = nextUserId
      let stored: { userId?: string; queue?: Queued<T>[] } = {}
      try {
        stored = JSON.parse(storage.getString(storageKey) ?? '{}')
      } catch {
        // Unreadable, so there is nothing to recover.
      }
      const mine = stored.userId === nextUserId ? (stored.queue ?? []) : []
      setQueue(mine.map((entry) => (entry.state === 'sending' ? { ...entry, state: 'waiting' } : entry)))
    },

    /**
     * Lets go of the queue without erasing it. The server can end a session by itself, and the
     * same user will be back for what they added.
     */
    close() {
      userId = null
      connection = null
      queue = []
      listeners.forEach((listener) => listener())
    },

    /** Erases the queue: the user signed out or deleted their account. */
    clear() {
      setQueue([])
    },

    /** Queues a new row. */
    add(input: T) {
      if (!userId) throw new Error('Not signed in.')
      setQueue([...queue, { input, state: 'sending', attempted: false, edited: false, deleted: false }])
      requestSend()
    },

    /** Queues a changed row, given whole: one the server has, or one still on its way there. */
    save(input: T) {
      if (!userId) throw new Error('Not signed in.')
      const entry = find(keyOf(input))
      if (entry) {
        change(keyOf(input), {
          input,
          deleted: false,
          edited: entry.edited || entry.attempted,
          state: entry.state === 'refused' ? 'sending' : entry.state,
        })
      } else {
        setQueue([...queue, { input, isSaved: true, state: 'sending', attempted: false, edited: false, deleted: false }])
      }
      requestSend()
    },

    /** Queues the removal of a row, or just forgets one the server never heard of. */
    remove(input: T) {
      if (!userId) throw new Error('Not signed in.')
      const entry = find(keyOf(input))
      if (!entry) setQueue([...queue, { input, isSaved: true, state: 'sending', attempted: false, edited: false, deleted: true }])
      else if (entry.isSaved || entry.attempted) change(keyOf(input), { deleted: true })
      else drop(keyOf(input))
      requestSend()
    },

    /** Forgets rows without sending anything, because something they depended on is gone. */
    discard(matches: (input: T) => boolean) {
      if (queue.some((entry) => matches(entry.input))) setQueue(queue.filter((entry) => !matches(entry.input)))
    },
  }
}

export type Outbox<T> = ReturnType<typeof createOutbox<T>>

/** A row as shown: one still in the queue says why it isn't saved. */
export type Shown<T> = T & { unsaved?: 'waiting' | 'refused' }
export type ShownManualTransaction = Shown<ManualTransaction>
export type ShownOverride = Shown<TransactionOverride>

/** The server's list with the queue laid over it, since the queue has the newest version of its own. */
export function withQueued<T extends object>(list: T[], queue: readonly Queued<T>[], keyOf: (input: T) => string): Shown<T>[] {
  if (queue.length === 0) return list
  const queued = new Map(queue.map((entry) => [keyOf(entry.input), entry]))
  const show = ({ input, state, deleted }: Queued<T>): Shown<T>[] =>
    deleted ? [] : [state === 'sending' ? input : { ...input, unsaved: state }]
  const listed = list.flatMap((row) => {
    const entry = queued.get(keyOf(row))
    queued.delete(keyOf(row))
    return entry ? show(entry) : [row]
  })
  return [...[...queued.values()].flatMap(show), ...listed]
}

/** The list with this row in it: in place of the one it replaces, or first. */
export function withRow<T>(list: T[], row: T, keyOf: (input: T) => string): T[] {
  const index = list.findIndex((other) => keyOf(other) === keyOf(row))
  return index === -1 ? [row, ...list] : list.map((other, i) => (i === index ? row : other))
}

type AnyOutbox = Pick<Outbox<unknown>, 'sendAll' | 'hold' | 'onQueued'>

/**
 * Sends several queues in order: everything in one tier before the next, so a new category gets there
 * before the transactions in it. Queueing anything starts a run. The function returned starts one too;
 * it is safe to call at any time and never rejects.
 */
export function sendInOrder(tiers: AnyOutbox[][]): () => Promise<void> {
  let running: Promise<void> | null = null
  let again = false

  async function run() {
    while (again) {
      again = false
      let reached = true
      for (const tier of tiers) {
        if (reached) reached = (await Promise.all(tier.map((outbox) => outbox.sendAll()))).every(Boolean)
        else tier.forEach((outbox) => outbox.hold())
      }
    }
  }
  function flush() {
    again = true
    running ??= run().finally(() => {
      running = null
    })
    return running
  }
  tiers.flat().forEach((outbox) => outbox.onQueued(() => void flush()))
  return flush
}
