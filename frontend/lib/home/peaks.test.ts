import { describe, expect, it } from 'vitest'
import { pinesPath, rangePaths, type Summit } from './peaks'

const summits: readonly Summit[] = [[0.1, 0.8], [0.5, 0.5], [0.9, 0.9]]
const range = { summits, pass: 0.4, width: 400, height: 300, seed: 2 }
const points = (path: string) => [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }))

describe('rangePaths', () => {
  it('peaks where it was told to, and nowhere higher', () => {
    const line = points(rangePaths(range).outline)
    expect(line).toContainEqual({ x: 40, y: 60 })
    expect(line).toContainEqual({ x: 360, y: 30 })
    expect(Math.min(...line.map((p) => p.y))).toBe(30)
  })
  it('drops to a pass between two summits', () => {
    const between = points(rangePaths(range).outline).filter((p) => p.x > 80 && p.x < 180)
    expect(Math.max(...between.map((p) => p.y))).toBeGreaterThan(150)
  })
  it('shades one side of every summit', () => {
    expect(rangePaths(range).shade.match(/M/g)).toHaveLength(summits.length)
  })
  it('has nothing to draw before it has a width', () => {
    expect(rangePaths({ ...range, width: 0 })).toEqual({ outline: '', shade: '' })
  })
})

it('stands pines the whole way across, on ground clear of the bottom', () => {
  const row = { width: 400, height: 300, tallest: 40, ground: 90, seed: 1 }
  const trees = points(pinesPath(row))
  expect(Math.max(...trees.map((p) => p.x))).toBeGreaterThan(400)
  expect(Math.min(...trees.map((p) => p.y))).toBeGreaterThan(300 - 90 - 40 - 10)
  expect(Math.max(...trees.map((p) => p.y))).toBe(300)
  expect(pinesPath({ ...row, width: 0 })).toBe('')
})
