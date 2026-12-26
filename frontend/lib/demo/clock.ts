/**
 * The moment every demo launch starts at: 9:41 on the phone's own clock, matching the status bar.
 * The sample data ends here, so this is the only date to change to move it all.
 */
export const DEMO_NOW = { year: 2026, month: 6, day: 18, hour: 9, minute: 41 } as const

const pad = (n: number) => String(n).padStart(2, '0')
export const DEMO_TODAY = `${DEMO_NOW.year}-${pad(DEMO_NOW.month)}-${pad(DEMO_NOW.day)}`

/**
 * A Date that started at `start` when it was made, and runs from there. Only "now" is moved: a date
 * built from parts, and everything else about Date, is untouched.
 */
export function shiftedDate(RealDate: DateConstructor, start: Date): DateConstructor {
  const offset = start.getTime() - RealDate.now()
  const now = () => RealDate.now() + offset
  return new Proxy(RealDate, {
    construct: (target, args) => (args.length === 0 ? new target(now()) : Reflect.construct(target, args)),
    get: (target, key) => (key === 'now' ? now : Reflect.get(target, key)),
  })
}
