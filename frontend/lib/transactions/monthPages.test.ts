import { describe, expect, it } from 'vitest'
import { monthAt, monthIndex, monthsReady, placeMonth, READY_STEPS } from './monthPages'

const JUNE = monthIndex({ year: 2026, month: 6 })

describe('monthIndex', () => {
  it('runs on over a year end, both ways', () => {
    const december = monthIndex({ year: 2026, month: 12 })
    expect(monthAt(december)).toEqual({ year: 2026, month: 12 })
    expect(monthAt(december + 1)).toEqual({ year: 2027, month: 1 })
    expect(monthAt(monthIndex({ year: 2026, month: 1 }) - 1)).toEqual({ year: 2025, month: 12 })
  })
})

describe('placeMonth', () => {
  const place = { index: JUNE, slot: 4, from: null }

  it('keeps a swiped-to month beside the last', () => {
    expect(placeMonth(place, JUNE + 1, true)).toEqual({ index: JUNE + 1, slot: 5, from: JUNE })
    expect(placeMonth(place, JUNE - 1, true)).toEqual({ index: JUNE - 1, slot: 3, from: JUNE })
  })

  it('puts a picked month where the last one was', () => {
    expect(placeMonth(place, JUNE - 7, false)).toEqual({ index: JUNE - 7, slot: 4, from: JUNE })
  })
})

describe('monthsReady', () => {
  it('starts with the month alone, then the one before it, then both sides', () => {
    expect(monthsReady({ index: JUNE, from: null }, 0)).toEqual([JUNE])
    expect(monthsReady({ index: JUNE, from: null }, 1)).toEqual([JUNE - 1, JUNE])
    expect(monthsReady({ index: JUNE, from: null }, READY_STEPS)).toEqual([JUNE - 1, JUNE, JUNE + 1])
  })

  it('keeps the month just left, and builds on ahead of the way it was swiped', () => {
    expect(monthsReady({ index: JUNE, from: JUNE - 1 }, 0)).toEqual([JUNE - 1, JUNE])
    expect(monthsReady({ index: JUNE, from: JUNE - 1 }, 1)).toEqual([JUNE - 1, JUNE, JUNE + 1])
    expect(monthsReady({ index: JUNE, from: JUNE + 1 }, 1)).toEqual([JUNE - 1, JUNE, JUNE + 1])
  })

  it('drops a month jumped from', () => {
    expect(monthsReady({ index: JUNE, from: JUNE - 5 }, 0)).toEqual([JUNE])
  })
})
