import { hasInstallMarker } from '@/lib/storage/install'
import { preferences, WHATS_NEW_SEEN_KEY } from '@/lib/storage/preferences'
import { WHATS_NEW_RELEASES, type WhatsNewRelease } from './releases'

/**
 * A new install counts every release so far as seen: a new user never saw the old app, so nothing
 * is "new" to them, and they get the sheet from the next release on.
 *
 * Done when this module loads, on the first launch's first moments, and not when the sheet mounts:
 * a new user may quit during onboarding and only reach the tabs on a later launch, when it's too
 * late to tell. It also has to run before usePurgeSessionOnFreshInstall writes the install marker,
 * which is why app/_layout.tsx imports this module.
 */
if (!hasInstallMarker() && WHATS_NEW_RELEASES[0]) {
  preferences.set(WHATS_NEW_SEEN_KEY, WHATS_NEW_RELEASES[0].id)
}

/** The release to show, or null when the newest one is the one this user last closed. */
export function pendingRelease(releases: WhatsNewRelease[], lastSeenId: string | undefined): WhatsNewRelease | null {
  const latest = releases[0]
  return latest && latest.id !== lastSeenId ? latest : null
}

export function currentPendingRelease(): WhatsNewRelease | null {
  return pendingRelease(WHATS_NEW_RELEASES, preferences.getString(WHATS_NEW_SEEN_KEY))
}

/** Called when the sheet is closed: it won't come back until a release with a new id is added. */
export function markReleaseSeen(id: string): void {
  preferences.set(WHATS_NEW_SEEN_KEY, id)
}
