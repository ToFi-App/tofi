import { describe, expect, it } from 'vitest'
import { topShares } from './topShares'

describe('topShares', () => {
  const share = (id: string, amount: number) => ({ id, name: id, color: '#000000', amount })
  it('ranks them, and drops empty ones', () => {
    expect(topShares([share('a', 1), share('b', 3), share('c', 0)], 5, '#999999').map((s) => s.id)).toEqual(['b', 'a'])
  })
  it('adds the rest up without losing a cent', () => {
    const top = topShares([5, 4, 3, 2, 1].map((n) => share(`c${n}`, n)), 3, '#999999')
    expect(top.map((s) => s.name)).toEqual(['c5', 'c4', '3 more'])
    expect(top.reduce((sum, s) => sum + s.amount, 0)).toBe(15)
  })
})
