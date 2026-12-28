import { describe, expect, it } from 'vitest'
import { ringSweeps, topShares } from './widgets'

describe('topShares', () => {
  const share = (id: string, amount: number) => ({ id, name: id, color: '#000000', amount })
  it('ranks them, and drops empty ones', () => {
    expect(topShares([share('a', 1), share('b', 3), share('c', 0)], 5, '#999999').map((s) => s.id)).toEqual(['b', 'a'])
  })
  it('adds the rest up without losing a cent', () => {
    const top = topShares([5, 4, 3, 2, 1].map((n) => share(`c${n}`, n)), 3, '#999999')
    expect(top.map((s) => s.name)).toEqual(['c5', 'c4', 'Other'])
    expect(top.reduce((sum, s) => sum + s.amount, 0)).toBe(15)
  })
})

describe('ringSweeps', () => {
  const sum = (sweeps: number[]) => sweeps.reduce((a, b) => a + b, 0)
  it('is true to each share when every slice is big enough', () => {
    expect(ringSweeps([50, 25, 25], 20)).toEqual([180, 90, 90])
  })
  it('keeps a tiny slice visible and still closes the ring', () => {
    const sweeps = ringSweeps([98, 1, 1], 20)
    expect(sweeps[1]).toBeCloseTo(20)
    expect(sum(sweeps)).toBeCloseTo(360)
  })
  it('never overfills, however many slices there are', () => {
    expect(sum(ringSweeps(Array(30).fill(1), 20))).toBeCloseTo(360)
    expect(ringSweeps([0, 0], 20)).toEqual([0, 0])
  })
})
