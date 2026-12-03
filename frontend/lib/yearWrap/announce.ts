import { useEffect, useRef, useSyncExternalStore } from 'react'
import * as Notifications from 'expo-notifications'
import { MMKV } from 'react-native-mmkv'
import { featureFlagClient } from '@/lib/featureFlags/client'
import { readNotificationPermission } from '@/lib/notifications/permission'
import { YEAR_WRAP_FLAG } from '@/lib/yearWrap/flag'
import { wrapYear } from '@/lib/yearWrap/computeYearWrap'
import { planAnnouncement, YEAR_WRAP_NOTIFICATION } from '@/lib/yearWrap/announcement'

/**
 * Announcing the year-end recap: a local notification once the `year-wrap` flag is on, the red
 * badge on the app icon until the recap is opened, and the plumbing that opens the recap when the
 * notification is tapped. Nothing here is sent from a server — the phone notices the flag itself,
 * when the app is open or on a background wake (lib/background/budgetAlertTask.ts).
 *
 * The marks are per recap year (wrapYear), so next year's recap is announced afresh.
 */
const store = new MMKV({ id: 'ledge-year-wrap' })
const BADGED_KEY = 'badged'
const notifiedKey = (year: number) => `notified:${year}`
const seenKey = (year: number) => `seen:${year}`

const seenListeners = new Set<() => void>()

export function isYearWrapSeen(today: Date = new Date()): boolean {
  return store.getBoolean(seenKey(wrapYear(today))) === true
}

/** Whether this year's recap has been opened on this install, kept up to date for the banner's dot. */
export function useYearWrapSeen(): boolean {
  return useSyncExternalStore(
    (listener) => {
      seenListeners.add(listener)
      return () => seenListeners.delete(listener)
    },
    () => isYearWrapSeen(),
  )
}

async function setBadge(count: 0 | 1): Promise<void> {
  await Notifications.setBadgeCountAsync(count)
  if (count) store.set(BADGED_KEY, true)
  else store.delete(BADGED_KEY)
}

/**
 * Brings the notification and the badge in line with the flag. Safe to call as often as anything
 * likes: the notification goes out once a year, the badge is only touched when it needs to change.
 * Never asks for notification permission.
 */
export async function announceYearWrap(enabled: boolean, today: Date = new Date()): Promise<void> {
  const year = wrapYear(today)
  const { granted } = await readNotificationPermission()
  const plan = planAnnouncement({
    enabled,
    notified: store.getBoolean(notifiedKey(year)) === true,
    seen: store.getBoolean(seenKey(year)) === true,
    badged: store.getBoolean(BADGED_KEY) === true,
    permitted: granted,
  })
  if (plan.notify) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Your ${year} in ToFi is ready ✨`,
        body: 'See where your money went this year, one card at a time.',
        data: { type: YEAR_WRAP_NOTIFICATION },
        badge: 1,
      },
      trigger: null,
    })
    store.set(notifiedKey(year), true)
  }
  if (plan.badge !== null) await setBadge(plan.badge)
}

/** How long a background wake waits for PostHog before going on the flags it has cached. */
const FLAG_FETCH_TIMEOUT_MS = 8000

/**
 * The background wake's turn: fetch the flags (the app may not have been opened since the flag
 * was turned on), then announce as the open app would. Falls back on the cached flags when
 * PostHog doesn't answer in time, since a wake only lasts about 30 seconds.
 */
export async function refreshYearWrapAnnouncement(): Promise<void> {
  const client = featureFlagClient
  if (!client) return
  await Promise.race([
    client.reloadFeatureFlagsAsync().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, FLAG_FETCH_TIMEOUT_MS)),
  ])
  await announceYearWrap(client.isFeatureEnabled(YEAR_WRAP_FLAG) === true)
}

/**
 * The recap has been opened: no more badge, no notification left waiting in Notification Centre,
 * and no dot on the banner.
 */
export async function markYearWrapSeen(today: Date = new Date()): Promise<void> {
  const year = wrapYear(today)
  if (store.getBoolean(seenKey(year)) !== true) {
    store.set(seenKey(year), true)
    for (const listener of seenListeners) listener()
  }
  if (store.getBoolean(BADGED_KEY) === true) await setBadge(0)
  const presented = await Notifications.getPresentedNotificationsAsync()
  await Promise.all(
    presented
      .filter((n) => n.request.content.data?.type === YEAR_WRAP_NOTIFICATION)
      .map((n) => Notifications.dismissNotificationAsync(n.request.identifier)),
  )
}

// --- Opening the recap from anywhere --------------------------------------------------------

let openRequested = false
const openListeners = new Set<() => void>()

/** Asks whoever shows the recap (YearWrapHost) to open it, now or as soon as it mounts. */
export function requestYearWrapOpen(): void {
  openRequested = true
  for (const listener of openListeners) listener()
}

/** Runs `onOpen` for every request to open the recap, including one made before it mounted. */
export function useYearWrapOpenRequests(onOpen: () => void): void {
  const latest = useRef(onOpen)
  latest.current = onOpen
  useEffect(() => {
    const take = () => {
      if (!openRequested) return
      openRequested = false
      latest.current()
    }
    openListeners.add(take)
    take()
    return () => {
      openListeners.delete(take)
    }
  }, [])
}

// Responses already acted on, so a remount doesn't reopen the recap for the same tap.
const handledResponses = new Set<string>()

/**
 * Opens the recap when its notification is tapped, whether that launched the app or brought it
 * back from the background (useLastNotificationResponse covers both).
 */
export function useYearWrapNotificationTaps(): void {
  const response = Notifications.useLastNotificationResponse()
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return
    const { identifier, content } = response.notification.request
    if (content.data?.type !== YEAR_WRAP_NOTIFICATION || handledResponses.has(identifier)) return
    handledResponses.add(identifier)
    requestYearWrapOpen()
  }, [response])
}
