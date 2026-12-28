/** At the latest, so what waits still comes while something else keeps the app busy. */
const LATEST_MS = 400

/** Runs `work` once the JS thread has nothing more pressing. Returns how to call it off. */
export function whenIdle(work: () => void): () => void {
  if (typeof requestIdleCallback !== 'function') {
    const timer = setTimeout(work, 16)
    return () => clearTimeout(timer)
  }
  const handle = requestIdleCallback(work, { timeout: LATEST_MS })
  return () => cancelIdleCallback(handle)
}
