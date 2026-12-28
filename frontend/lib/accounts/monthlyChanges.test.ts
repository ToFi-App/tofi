import { expect, it } from 'vitest'
import { monthlyChanges } from './monthlyChanges'

const day = (start: string, netWorth: number, change: number) => ({ start, netWorth, change })

it('measures each month from where it opened', () => {
  const days = [day('2026-04-29', 100, 0), day('2026-04-30', 120, 20), day('2026-05-01', 90, -30), day('2026-05-02', 95, 5)]
  expect(monthlyChanges(days)).toEqual([
    { month: '2026-04', change: 20 },
    { month: '2026-05', change: -25 },
  ])
})

it('keeps only the latest months, and has none without a history', () => {
  const days = ['01', '02', '03'].map((m) => day(`2026-${m}-01`, 10, 1))
  expect(monthlyChanges(days, 2).map((m) => m.month)).toEqual(['2026-02', '2026-03'])
  expect(monthlyChanges([])).toEqual([])
})
