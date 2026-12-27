/**
 * The day the made-up data ends on: 9:41, matching the status bar in App Store pictures. Everything in
 * it is placed relative to this, so it is the only date to change to move it all.
 */
export const SAMPLE_NOW = { year: 2026, month: 6, day: 18, hour: 9, minute: 41 } as const

const pad = (n: number) => String(n).padStart(2, '0')
export const SAMPLE_TODAY = `${SAMPLE_NOW.year}-${pad(SAMPLE_NOW.month)}-${pad(SAMPLE_NOW.day)}`
