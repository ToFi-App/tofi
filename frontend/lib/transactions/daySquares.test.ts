import { describe, expect, it } from 'vitest'
import { blendStops, dayHeat, daySquares, isCalendarShade, monthDayActivity, netShadeLevel } from './daySquares'

const colorOf = (id: string | null) => (id ? `#${id}` : '#none')

describe('daySquares', () => {
  it('orders a day’s categories largest first, shading each by its share of the day', () => {
    const { squares, more } = daySquares(new Map<string | null, number>([['b', 25], ['a', 75]]), colorOf)
    expect(squares).toEqual([
      { key: 'a', color: '#a', share: 0.75 },
      { key: 'b', color: '#b', share: 0.25 },
    ])
    expect(more).toBe(false)
  })

  it('shows four and flags the rest', () => {
    const day = new Map<string | null, number>([['a', 5], ['b', 4], ['c', 3], ['d', 2], ['e', 1]])
    const { squares, more } = daySquares(day, colorOf)
    expect(squares.map((s) => s.key)).toEqual(['a', 'b', 'c', 'd'])
    expect(more).toBe(true)
  })

  it('is empty for a day with no spending', () => {
    expect(daySquares(undefined, colorOf)).toEqual({ squares: [], more: false })
  })
})

describe('dayHeat', () => {
  // Feed convention: a positive net is money out (a spending day), negative is money in.
  const extremes = { biggestSpend: 200, biggestIncome: 2000 }

  it('shades a net spending day red, against the month’s biggest spending day', () => {
    expect(dayHeat(50, extremes)).toEqual({ tone: 'expense', intensity: 0.25 })
  })

  it('shades a net income day green, on its own scale so a paycheck doesn’t flatten spending', () => {
    expect(dayHeat(-500, extremes)).toEqual({ tone: 'income', intensity: 0.25 })
  })

  it('leaves a day with no net movement unshaded', () => {
    expect(dayHeat(0, extremes)).toEqual({ tone: 'expense', intensity: 0 })
    expect(dayHeat(null, extremes)).toEqual({ tone: 'expense', intensity: 0 })
  })
})

describe('blendStops', () => {
  it('places each colour at the middle of its share, so bigger categories hold more of the cell', () => {
    const stops = blendStops([
      { key: 'a', color: '#a', share: 0.5 },
      { key: 'b', color: '#b', share: 0.3 },
      { key: 'c', color: '#c', share: 0.2 },
    ])
    expect(stops).toEqual([
      { offset: 0, color: '#a' },
      { offset: 0.25, color: '#a' },
      { offset: 0.65, color: '#b' },
      { offset: 0.9, color: '#c' },
      { offset: 1, color: '#c' },
    ])
  })

  it('is a single flat colour for one category', () => {
    expect(blendStops([{ key: 'a', color: '#a', share: 1 }])).toEqual([
      { offset: 0, color: '#a' },
      { offset: 1, color: '#a' },
    ])
  })

  it('is empty with no categories', () => {
    expect(blendStops([])).toEqual([])
  })
})

describe('isCalendarShade', () => {
  it('accepts the two looks and nothing else, so a stale stored value falls back', () => {
    expect(isCalendarShade('category')).toBe(true)
    expect(isCalendarShade('net')).toBe(true)
    expect(isCalendarShade('heatmap')).toBe(false)
    expect(isCalendarShade(undefined)).toBe(false)
  })
})

describe('monthDayActivity', () => {
  it('scales each day against the month’s biggest day of its own direction', () => {
    const activity = monthDayActivity(
      new Map([
        ['2026-12-01', { net: 50 }],
        ['2026-12-02', { net: 200 }],
        ['2026-12-03', { net: -1000 }],
        ['2026-12-04', { net: -250 }],
      ]),
      new Map(),
      colorOf,
    )
    expect(activity.get('2026-12-01')?.heat).toEqual({ tone: 'expense', intensity: 0.25 })
    expect(activity.get('2026-12-02')?.heat).toEqual({ tone: 'expense', intensity: 1 })
    expect(activity.get('2026-12-03')?.heat).toEqual({ tone: 'income', intensity: 1 })
    expect(activity.get('2026-12-04')?.heat).toEqual({ tone: 'income', intensity: 0.25 })
  })
})

describe('netShadeLevel', () => {
  it('follows a square root, so a day a quarter the size of the biggest reads half as dark', () => {
    expect(netShadeLevel(0.25)).toBe(0.5)
    expect(netShadeLevel(0.01)).toBeCloseTo(0.1)
  })

  it('keeps the ends where they were', () => {
    expect(netShadeLevel(0)).toBe(0)
    expect(netShadeLevel(1)).toBe(1)
  })
})
