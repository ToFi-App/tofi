import { describe, expect, it } from 'vitest'
import { dayHeights, growing, ridgePath } from './hills'

const outline = (path: string) => [...path.matchAll(/L (\S+) (\S+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) })).slice(0, -1)
const ridge = (heights: number[]) => ridgePath({ heights, width: 300, baseY: 100, rise: 80, floorY: 160, seed: 5 })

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

describe('growing', () => {
  const from = Array<number>(30).fill(100)
  const to = Array.from({ length: 30 }, (_, i) => 40 + i)
  it('starts as one shape and ends exactly as the other', () => {
    expect(growing(from, to, 0)).toEqual(from)
    growing(from, to, 1).forEach((y, i) => expect(y).toBeCloseTo(to[i]))
  })
  it('raises the 1st first and the last day last', () => {
    const half = growing(from, to, 0.5)
    const share = (i: number) => (from[i] - half[i]) / (from[i] - to[i])
    expect(share(0)).toBeGreaterThan(share(15))
    expect(share(15)).toBeGreaterThan(share(29))
  })
})
