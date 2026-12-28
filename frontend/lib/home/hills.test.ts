import { describe, expect, it } from 'vitest'
import { dayHeights, fullHeightDay, ridgePath } from './hills'

const outline = (path: string) => [...path.matchAll(/L (\S+) (\S+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) })).slice(0, -1)
const ridge = (heights: number[]) => ridgePath({ heights, width: 300, baseY: 100, rise: 80, floorY: 160, seed: 5 })

describe('fullHeightDay', () => {
  it('keeps rent from flattening the rest of the month', () => {
    const month = [1650, 20, 40, 60, 80, 100, 30, 50, 70, 90]
    const heights = dayHeights(month, fullHeightDay([month]))
    expect(heights[0]).toBe(1)
    expect(heights[5]).toBeGreaterThan(0.6)
  })
  it('never asks for more than the biggest day, and has none with nothing spent', () => {
    expect(fullHeightDay([[10], [10]])).toBe(10)
    expect(fullHeightDay([[0, 0]])).toBe(0)
  })
})

describe('dayHeights', () => {
  it('measures every month against the same biggest day', () => {
    expect(dayHeights([0, 50, 100], 100)[2]).toBe(1)
    expect(dayHeights([100], 400)[0]).toBeLessThan(1)
  })
  it('is level ground with nothing spent', () => {
    expect(dayHeights([0, 0], 0)).toEqual([0, 0])
  })
})

describe('ridgePath', () => {
  it('peaks over the day that spent most', () => {
    const heights = Array.from({ length: 31 }, (_, i) => (i === 20 ? 1 : 0))
    const top = outline(ridge(heights)).reduce((a, b) => (b.y < a.y ? b : a))
    expect(Math.abs(top.x - 200)).toBeLessThan(15)
  })
  it('stays gentle and on screen for an empty month', () => {
    const ys = outline(ridge(Array(30).fill(0))).map((p) => p.y)
    expect(Math.min(...ys)).toBeGreaterThan(70)
    expect(Math.max(...ys)).toBeLessThan(130)
  })
  it('is the same land every time', () => {
    expect(ridge([0, 1, 0])).toBe(ridge([0, 1, 0]))
  })
})
