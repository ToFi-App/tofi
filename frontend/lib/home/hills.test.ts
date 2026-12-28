import { describe, expect, it } from 'vitest'
import { dayHeights, ridgeInView, ridgePath } from './hills'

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

describe('ridgePath of heights already spread', () => {
  it('runs straight from one day to the next, with no bump on each', () => {
    const points = outline(ridgePath({ heights: Array<number>(30).fill(1), width: 300, baseY: 100, rise: 80, floorY: 160, seed: 5, roughness: 0, isSpread: true }))
    points.forEach(({ y }) => expect(y).toBeCloseTo(20))
  })
})

describe('ridgeInView', () => {
  // Every month opens with the rent.
  const month = Array.from({ length: 30 }, (_, i) => (i === 0 ? 1 : 0.1))
  const peakOf = (heights: number[]) => heights.indexOf(Math.max(...heights))
  it('sets the same month down somewhere different on each ridge', () => {
    const peaks = Array.from({ length: 6 }, (_, i) => peakOf(ridgeInView(month, i)))
    peaks.slice(1).forEach((peak, i) => expect(Math.abs(peak - peaks[i])).toBeGreaterThan(3))
  })
  it('keeps to the heights a ridge is drawn from', () => {
    for (let i = 0; i < 6; i++) {
      const heights = ridgeInView(month, i)
      expect(heights).toHaveLength(30)
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(0)
      expect(Math.max(...heights)).toBeLessThanOrEqual(1)
    }
    expect(ridgeInView([], 0)).toEqual([])
  })
  it('gives every ridge a summit and a valley, even after a month of nothing', () => {
    for (const days of [month, Array<number>(30).fill(0)]) {
      const heights = ridgeInView(days, 0)
      expect(Math.min(...heights)).toBeCloseTo(0)
      expect(Math.max(...heights)).toBeCloseTo(1)
    }
  })
})
