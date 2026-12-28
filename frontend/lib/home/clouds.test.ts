import { describe, expect, it } from 'vitest'
import { cloudPath } from './clouds'

const bank = { width: 390, y: 100, size: 40, floorY: 300, seed: 1 }
const puffs = (path: string) => [...path.matchAll(/M (\S+) (\S+) a (\S+)/g)].map(([, left, middle, r]) => ({ left: Number(left), right: Number(left) + Number(r) * 2, middle: Number(middle), r: Number(r) }))

describe('cloudPath', () => {
  it('covers the whole width, each puff running into the next', () => {
    const row = puffs(cloudPath(bank))
    expect(row[0].left).toBeLessThanOrEqual(0)
    expect(row.at(-1)!.right).toBeGreaterThan(bank.width)
    row.slice(1).forEach((p, i) => expect(p.left).toBeLessThan(row[i].right))
  })
  it('heaps up in places and stays low in others', () => {
    const middles = puffs(cloudPath(bank)).map((p) => p.middle)
    expect(Math.max(...middles)).toBe(bank.y)
    expect(Math.min(...middles)).toBeLessThan(bank.y - bank.size * 0.5)
  })
  it('is the same cloud every time, and none before it has a width', () => {
    expect(cloudPath(bank)).toBe(cloudPath(bank))
    expect(cloudPath({ ...bank, width: 0 })).toBe('')
  })
})
