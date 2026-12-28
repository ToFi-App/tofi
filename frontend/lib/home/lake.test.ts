import { describe, expect, it } from 'vitest'
import { waterBands, waterColor } from './lake'

const tops = (crest: string) => [...crest.matchAll(/[ML] \S+ (\S+)/g)].map(([, y]) => Number(y))

describe('waterBands', () => {
  it('starts level at the far shore and gets wider bands nearer', () => {
    const bands = waterBands(390, 100, 900)
    expect(new Set(tops(bands[0].crest))).toEqual(new Set([100]))
    const starts = bands.map((b) => b.nearness)
    expect([starts[0], starts.at(-1)]).toEqual([0, 1])
    const gaps = starts.slice(1).map((s, i) => s - starts[i])
    gaps.slice(1).forEach((gap, i) => expect(gap).toBeGreaterThan(gaps[i]))
  })
  it('stays inside the page, and has nothing to draw before it has a size', () => {
    waterBands(390, 100, 900).forEach((b) => expect(Math.min(...tops(b.crest))).toBeGreaterThan(90))
    expect(waterBands(0, 100, 900)).toEqual([])
    expect(waterBands(390, 100, 100)).toEqual([])
  })
})

it('runs out into the page', () => {
  expect(waterColor('#A8D2D4', '#F1F6F4', 0).toUpperCase()).toBe('#A8D2D4')
  expect(waterColor('#A8D2D4', '#F1F6F4', 1).toUpperCase()).toBe('#F1F6F4')
})
