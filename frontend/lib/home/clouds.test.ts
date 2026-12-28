import { describe, expect, it } from 'vitest'
import { cloudPath } from './clouds'

const bank = { width: 390, y: 100, size: 50, floorY: 300, seed: 1 }
const puffs = (path: string) => [...path.matchAll(/M (\S+) (\S+) a (\S+)/g)].map(([, x, top, r]) => ({ x: Number(x), top: Number(top), r: Number(r) }))

describe('cloudPath', () => {
  it('covers the whole width, each puff running into the next', () => {
    const row = puffs(cloudPath(bank))
    expect(row[0].x).toBeLessThanOrEqual(0)
    expect(row.at(-1)!.x + row.at(-1)!.r).toBeGreaterThan(bank.width)
    row.slice(1).forEach((p, i) => expect(p.x - p.r).toBeLessThan(row[i].x + row[i].r))
  })
  it('keeps its tops near where they were asked for', () => {
    puffs(cloudPath(bank)).forEach(({ top }) => {
      expect(top).toBeGreaterThan(bank.y - bank.size)
      expect(top).toBeLessThan(bank.y)
    })
  })
  it('is the same cloud every time, and none before it has a width', () => {
    expect(cloudPath(bank)).toBe(cloudPath(bank))
    expect(cloudPath({ ...bank, width: 0 })).toBe('')
  })
})
