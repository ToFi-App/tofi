import { describe, expect, it } from 'vitest'
import { dayHeights, ridgePath } from './hills'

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
  it('climbs to the right by as much as it is told, and leaves the left alone', () => {
    const at = (climb: number) => outline(ridgePath({ heights: Array<number>(30).fill(0), width: 300, baseY: 100, rise: 80, floorY: 160, seed: 5, climb }))
    const [level, climbing] = [at(0), at(40)]
    expect(climbing[0].y).toBe(level[0].y)
    expect(level[level.length - 1].y - climbing[climbing.length - 1].y).toBeCloseTo(40)
  })
  it('is no taller for the climb when the biggest day comes last', () => {
    const last = Array.from({ length: 30 }, (_, i) => (i === 29 ? 1 : 0))
    const topOf = (climb: number) => Math.min(...outline(ridgePath({ heights: last, width: 300, baseY: 100, rise: 80, floorY: 160, seed: 5, climb })).map((p) => p.y))
    expect(topOf(40)).toBeCloseTo(topOf(0), 0)
  })
  it('is the same land every time', () => {
    expect(ridge([0, 1, 0])).toBe(ridge([0, 1, 0]))
  })
})
