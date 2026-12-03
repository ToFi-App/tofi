import type { PushMessage } from './expoPush.js'

/**
 * The year-end recap announcement, sent from the server to every registered phone.
 *
 * A tap just opens the app; the recap itself opens from the banner on Home
 * (frontend/components/home/YearWrapBanner.tsx), which shows while the `year-wrap` flag is on.
 * No badge: the app has nothing that would take one down again.
 */
export function recapMessage(token: string, year: number): PushMessage {
  return {
    to: token,
    title: `Your ${year} in ToFi is ready ✨`,
    body: 'See where your money went this year, one card at a time.',
    data: { type: 'year-wrap' },
    sound: 'default',
  }
}
