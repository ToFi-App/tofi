/** Scrolling this far re-checks which images are close. Well inside the one-screen margin below. */
const CHECK_EVERY = 200

/**
 * Whether something at `y` in the window is on screen or within a screen's height of it, so an image
 * is ready before it scrolls in. A view that can't be measured counts as near: loading an image early
 * costs little, never showing it is a bug.
 */
export function isNearScreen(y: number, height: number, windowHeight: number): boolean {
  return !(y > windowHeight * 2 || y + height < -windowHeight)
}

/** One scroll view's images that haven't been near the screen yet, and when to look again. */
export interface LazyScope {
  /** Registers an image's check; returns how to remove it. */
  add: (check: () => void) => () => void
  /** Re-checks every waiting image, after anything moves them: new content above, a change of size. */
  checkAll: () => void
  /** Call on every scroll event; re-checks only once the scroll has gone far enough to matter. */
  scrolledTo: (offset: number) => void
}

export function createLazyScope(): LazyScope {
  const waiting = new Set<() => void>()
  let lastStep = 0
  const checkAll = () => {
    // A copy: an image that turns out to be near removes itself.
    for (const check of [...waiting]) check()
  }
  return {
    add: (check) => {
      waiting.add(check)
      return () => waiting.delete(check)
    },
    checkAll,
    scrolledTo: (offset) => {
      const step = lazyScrollStep(offset)
      if (step === lastStep) return
      lastStep = step
      checkAll()
    },
  }
}

/** The scroll position in units of CHECK_EVERY. A worklet, so animated scroll views can use it too. */
export function lazyScrollStep(offset: number): number {
  'worklet'
  return Math.floor(offset / CHECK_EVERY)
}
