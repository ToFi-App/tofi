import { SAMPLE_NOW, SAMPLE_TODAY } from './today'

/** Calendar days as YYYY-MM-DD, worked out in UTC so no timezone can move one. */
function iso(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + count)
  return iso(date)
}

/** 0 = Sunday. */
export function weekday(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay()
}

export function isWeekend(day: string): boolean {
  return weekday(day) === 0 || weekday(day) === 6
}

/** A day in the month that many months before the demo's own: `dayIn(0, 5)` is the 5th of this month. */
export function dayIn(monthsAgo: number, day: number): string {
  return iso(new Date(Date.UTC(SAMPLE_NOW.year, SAMPLE_NOW.month - 1 - monthsAgo, day)))
}

/** Every day from `from` through `to`. */
export function daysFrom(from: string, to: string = SAMPLE_TODAY): string[] {
  const days: string[] = []
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day)
  return days
}
