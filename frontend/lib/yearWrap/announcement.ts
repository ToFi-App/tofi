/**
 * What to do about announcing the year-end recap, decided from what's known and nothing else, so
 * the foreground and the background wake can't disagree.
 *
 * The recap is announced once a year per install: one notification, and the red badge on the app
 * icon until the recap has been opened. Turning the flag off takes the badge back down, so a
 * recap that's been switched off in January doesn't leave a "1" on the icon with nothing behind
 * it. Without notification permission there's nothing to do: iOS shows neither without it.
 */
export interface AnnouncementState {
  /** The `year-wrap` flag. */
  enabled: boolean
  /** Whether this year's notification has already gone out on this install. */
  notified: boolean
  /** Whether this year's recap has been opened. */
  seen: boolean
  /** Whether the badge on the icon is one this app put there. */
  badged: boolean
  /** Whether notifications (and with them the badge) are allowed. */
  permitted: boolean
}

export interface AnnouncementPlan {
  notify: boolean
  /** Set the badge to this, or leave it alone (null). */
  badge: 0 | 1 | null
}

export function planAnnouncement(state: AnnouncementState): AnnouncementPlan {
  const { enabled, notified, seen, badged, permitted } = state
  if (!enabled || seen) return { notify: false, badge: badged ? 0 : null }
  if (!permitted) return { notify: false, badge: null }
  return { notify: !notified, badge: badged ? null : 1 }
}

/** Marks a notification as the recap's, so a tap on it opens the recap. */
export const YEAR_WRAP_NOTIFICATION = 'year-wrap'
