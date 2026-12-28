/** Where a page is scrolled to, for the few pieces that follow it, so the page itself isn't drawn again as it scrolls. */
export interface ScrollPosition {
  /** Call on every scroll event; it only stores the figure and asks each follower whether its answer changed. */
  scrolledTo: (offset: number) => void
  get: () => number
  subscribe: (listener: () => void) => () => void
}

export function createScrollPosition(): ScrollPosition {
  const listeners = new Set<() => void>()
  let current = 0
  return {
    scrolledTo: (offset) => {
      if (offset === current) return
      current = offset
      for (const listener of listeners) listener()
    },
    get: () => current,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
