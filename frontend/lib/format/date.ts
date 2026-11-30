const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const FULL_DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * The form day headers use: "7/10 Friday" this year, "11/27/2024 Wednesday" in any other — the
 * weekday spelled out, since a header has the room and "Thu" reads as a code. A column too narrow
 * for it (a transfer pair's date) passes 'short' for "7/10 Fri".
 *
 * The year is conditional rather than always-on because most of a feed is the current year, where
 * the year is noise — but a feed can span several years at once (Apple Cash history reaches back
 * further than Plaid's sync window), and there a header omitting the year is indistinguishable from
 * the same calendar day in another year.
 *
 * `now` is a parameter rather than a clock read, matching formatRelativeTime: callers re-render on
 * their own tick, and the function stays testable without faking time. The current year comes from
 * the LOCAL calendar — which year it is for the reader — while the key itself is parsed as UTC, the
 * same split formatAsOfDate makes and for the same reason.
 */
export function formatDayLabel(dateKey: string, now: number, weekday: 'long' | 'short' = 'long'): string {
  const date = new Date(`${dateKey}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return dateKey

  const year = date.getUTCFullYear()
  const label = `${date.getUTCMonth() + 1}/${date.getUTCDate()}`
  const suffix = year === new Date(now).getFullYear() ? '' : `/${year}`
  return `${label}${suffix} ${(weekday === 'long' ? FULL_DAY_NAMES : DAY_NAMES)[date.getUTCDay()]}`
}

/**
 * A YYYY-MM-DD key written out for display: "Mon, Jul 20, 2026".
 *
 * Parsed as UTC and read back with getUTC*, so a transaction never shifts a day for a user west
 * of Greenwich — the key is a calendar date, not an instant. An unparseable key is returned as-is
 * rather than rendering "Invalid Date" at the top of a sheet.
 */
export function formatFullDate(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return dateKey
  return `${DAY_NAMES[date.getUTCDay()]}, ${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`
}


/**
 * A YYYY-MM-DD key as a short date: "Nov 6" this year, "Nov 6, 2025" in any other. For places that
 * only need to say which day, like a linked transaction's card, where an ISO key read as a code.
 *
 * `now` is a parameter, and the current year comes from the local calendar, for the same reasons as
 * formatDayLabel.
 */
export function formatShortDate(dateKey: string, now: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return dateKey
  const year = date.getUTCFullYear()
  const label = `${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCDate()}`
  return year === new Date(now).getFullYear() ? label : `${label}, ${year}`
}

const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

/**
 * How long ago an instant was, for freshness labels: "just now", "5 min ago", "3 days ago".
 *
 * Takes `now` as an argument rather than reading the clock, so callers re-render on their own
 * tick and the function stays testable without faking time.
 *
 * Null in and null out — an unfetched query has no timestamp, and "just now" would be a lie
 * about data that never arrived. A zero timestamp means the same thing (react-query's
 * dataUpdatedAt is 0 before the first successful fetch), so it is treated identically.
 *
 * A future timestamp reads as "just now": device clocks drift and a server timestamp can
 * legitimately lead the device, but "-3 min ago" is never the right thing to show a user.
 */
export function formatRelativeTime(timestamp: number | null, now: number): string | null {
  if (timestamp == null || timestamp === 0) return null
  const elapsed = now - timestamp
  if (elapsed < MINUTE_MS) return 'just now'
  if (elapsed < HOUR_MS) return `${Math.floor(elapsed / MINUTE_MS)} min ago`
  if (elapsed < DAY_MS) return `${Math.floor(elapsed / HOUR_MS)} hr ago`
  const days = Math.floor(elapsed / DAY_MS)
  return `${days} ${days === 1 ? 'day' : 'days'} ago`
}

/**
 * How stale an ISO 8601 instant is: "just now", "30 min ago", "2 days ago".
 *
 * A thin wrapper over formatRelativeTime that owns the parsing, so callers holding a
 * timestamp string never have to decide what a NaN parse should render. Null in, null out;
 * unparseable in, null out — a freshness label reading "Invalid Date" is worse than none.
 *
 * Date-only values ("2026-08-23") parse as UTC midnight per the ES spec, which is what makes
 * their age independent of the reader's timezone.
 */
export function formatRelativeIsoTime(isoDate: string | null, now: number): string | null {
  if (!isoDate) return null
  const timestamp = Date.parse(isoDate)
  if (Number.isNaN(timestamp)) return null
  return formatRelativeTime(timestamp, now)
}

/**
 * A Date written as "Aug 28, 2026", for an "as of" stamp.
 *
 * Reads the LOCAL calendar fields, unlike formatFullDate — this describes an instant the user
 * is living through ("right now"), not a stored calendar key, so their own date is the correct
 * one to show.
 */
export function formatAsOfDate(date: Date): string {
  return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`
}
