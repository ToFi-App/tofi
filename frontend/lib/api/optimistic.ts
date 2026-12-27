/**
 * Optimistic writes to a cached list: the screen changes the moment the user acts, and changes back
 * if the server says no.
 *
 * The usual recipe — snapshot the list, patch it, restore the snapshot on failure — breaks as soon as
 * two writes overlap: the first one's failure restores a list from before the second, and the first
 * one's refetch overwrites the second with a server that hasn't heard of it yet. Saving one
 * transaction can write three transfers at once here, so that is the normal case. Instead each list
 * keeps the data from before any write plus the patches still in play; a failure removes only its own
 * patch, and the refetch waits for the last write to finish.
 */

/** The part of a tRPC query's utils (`utils.transfers.list`) this needs. */
export interface CachedList<T> {
  getData(): T | undefined
  setData(input: undefined, data: NoInfer<T>): unknown
  cancel(): Promise<unknown>
  invalidate(): Promise<unknown>
}

interface Write<T, R> {
  /** The list as it will look once the server agrees. Must not change its argument. */
  apply: (current: T) => T
  /** Same, once the server has answered. For a new row, whose real id only the answer has. */
  applySaved?: (current: T, saved: R) => T
  request: () => Promise<R>
}

interface Layers {
  /** The list from before any of these writes. */
  base: unknown
  /** Writes still waiting on the server. */
  pending: number
  patches: Map<symbol, (current: never) => unknown>
}

const layersByList = new Map<string, Layers>()

/**
 * Applies the write to the cache before returning, sends it, then refetches the list in the
 * background. Rejects with the request's own error, after putting the list back.
 *
 * `name` identifies the list; every writer of one list must pass the same one.
 */
export async function writeOptimistically<T, R>(name: string, list: CachedList<T>, write: Write<T, R>): Promise<R> {
  const before = list.getData()
  // Nothing on screen to update. A first load already under way is left to finish.
  if (before === undefined) {
    const saved = await write.request()
    void list.invalidate()
    return saved
  }

  const layers = layersByList.get(name) ?? { base: before, pending: 0, patches: new Map() }
  layersByList.set(name, layers)
  const id = Symbol(name)
  layers.patches.set(id, write.apply)

  // A refetch already under way would land with the server's old list over the patch.
  void list.cancel()
  list.setData(undefined, write.apply(before))

  // False once the signed-in user has changed: this list now belongs to someone else.
  const isCurrent = () => layersByList.get(name) === layers
  const redraw = () => list.setData(undefined, [...layers.patches.values()].reduce((data, patch) => patch(data as never), layers.base) as T)

  layers.pending += 1
  try {
    const saved = await write.request()
    if (write.applySaved && isCurrent()) {
      const { applySaved } = write
      layers.patches.set(id, (current: T) => applySaved(current, saved))
      redraw()
    }
    return saved
  } catch (error) {
    layers.patches.delete(id)
    if (isCurrent()) redraw()
    throw error
  } finally {
    layers.pending -= 1
    if (layers.pending === 0 && isCurrent()) {
      layersByList.delete(name)
      void list.invalidate()
    }
  }
}

/** Forgets writes in flight when the signed-in user changes, so none can land in the next one's cache. */
export function resetOptimisticWrites(): void {
  layersByList.clear()
}

const OPTIMISTIC_PREFIX = 'optimistic-'
let lastId = 0

/** A stand-in id for a row the server hasn't created yet. */
export function optimisticId(): string {
  return `${OPTIMISTIC_PREFIX}${++lastId}`
}

/** True for a row still being created: the server doesn't know its id, so it can't be edited yet. */
export function isOptimisticId(id: string): boolean {
  return id.startsWith(OPTIMISTIC_PREFIX)
}
