import { useCallback, useRef, useState } from 'react'

export interface FeedSource {
  error: unknown
  /** Asks for the source again. Left out for the ones a pull already reloads by itself. */
  retry?: () => Promise<unknown>
}

/**
 * The feed is built from several requests, and any one failing puts the load-error banner up. This
 * is what takes it down again: `retryFailed`, run by a pull, asks again for just the ones that
 * failed, and `dismiss` hides the failures showing now. A later failure is a new error, so it shows.
 */
export function useFeedLoadErrors(sources: FeedSource[]) {
  const [dismissed, setDismissed] = useState<unknown[]>([])
  // Read through a ref, so both callbacks stay stable while the sources change every render.
  const latest = useRef(sources)
  latest.current = sources

  const retryFailed = useCallback(async () => {
    await Promise.all(latest.current.filter((source) => source.error).map((source) => source.retry?.()))
  }, [])
  const dismiss = useCallback(() => {
    setDismissed(latest.current.map((source) => source.error).filter(Boolean))
  }, [])

  const error = sources.find((source) => source.error && !dismissed.includes(source.error))?.error ?? null
  return { error, retryFailed, dismiss }
}
