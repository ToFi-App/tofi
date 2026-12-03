import * as Updates from 'expo-updates'

/** A background wake lasts about 30 seconds and the budget check still needs most of it. */
export const UPDATE_FETCH_TIMEOUT_MS = 10_000

/**
 * Downloads a waiting over-the-air update on a background wake, so a phone picks up new versions
 * without anyone opening the app. The app only checks for updates when it starts and runs what it
 * downloaded the start after that, so without this, someone who rarely opens ToFi could sit on an
 * old version for weeks (and miss, say, the year-end recap's announcement, which only exists in
 * the new one).
 *
 * Only downloads: the update takes over the next time the app starts, whether that's the user
 * opening it or the next background wake. Never reloads, which would cut the wake short.
 *
 * Stops waiting after UPDATE_FETCH_TIMEOUT_MS; a download still in flight then is retried on a
 * later wake.
 */
export async function fetchUpdateInBackground(): Promise<'fetched' | 'none' | 'skipped' | 'timed-out'> {
  // Off in development and in builds without an update URL.
  if (!Updates.isEnabled) return 'skipped'
  const attempt = (async () => {
    const check = await Updates.checkForUpdateAsync()
    if (!check.isAvailable) return 'none' as const
    const result = await Updates.fetchUpdateAsync()
    return result.isNew ? ('fetched' as const) : ('none' as const)
  })()
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<'timed-out'>((resolve) => {
    timer = setTimeout(() => resolve('timed-out'), UPDATE_FETCH_TIMEOUT_MS)
  })
  try {
    return await Promise.race([attempt, timeout])
  } finally {
    clearTimeout(timer)
  }
}
