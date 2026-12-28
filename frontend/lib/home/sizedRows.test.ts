import { describe, expect, it } from 'vitest'
import { sizedRows } from './sizedRows'

const of = (...amounts: number[]) => amounts.map((spent, i) => ({ id: `c${i}`, spent }))
const columns = (amounts: number[], total = amounts.reduce((a, b) => a + b, 0)) => sizedRows(of(...amounts), total).map((row) => row.map((t) => t.columns))

describe('sizedRows', () => {
  it('gives half the month a row, a real share two columns and the rest one', () => {
    expect(columns([61, 27, 6, 6])).toEqual([[3], [2, 1], [1]])
  })
  it('goes by the percent as it is printed', () => {
    expect(columns([49.5, 14.5, 36], 100)[0]).toEqual([3])
    expect(columns([14.6, 14.4, 71], 100).flat().sort()).toEqual([1, 2, 3])
  })
  it('puts the one with a row first, wherever it came', () => {
    expect(sizedRows(of(10, 60, 30), 100)[0][0].spent).toBe(60)
  })
  it('lets no more than two take two columns', () => {
    expect(columns([25, 25, 25, 25]).flat().filter((c) => c === 2)).toHaveLength(2)
  })
  it('never overfills a row or loses a category', () => {
    for (const amounts of [[], [100], [50, 50], [40, 30, 20, 5, 5], Array(11).fill(9), [0, 0, 0, 0]]) {
      const rows = columns(amounts)
      rows.forEach((row) => expect(row.reduce<number>((a, b) => a + b, 0)).toBeLessThanOrEqual(3))
      expect(rows.flat()).toHaveLength(amounts.length)
    }
  })
  it('is all single in a month with nothing in it', () => {
    expect(columns([0, 0], 0)).toEqual([[1, 1]])
  })
})
