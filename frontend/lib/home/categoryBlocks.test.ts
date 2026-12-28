import { describe, expect, it } from 'vitest'
import { categoryBlocks, shareLabel } from './categoryBlocks'

const of = (...amounts: number[]) => amounts.map((amount, i) => ({ id: `c${i}`, amount }))
const sizes = (amounts: number[]) => categoryBlocks(of(...amounts), amounts.reduce((a, b) => a + b, 0)).map((r) => r.blocks.length)

describe('categoryBlocks', () => {
  it('gives the big ones a row each, the bigger the taller, then the rest in threes', () => {
    const rows = categoryBlocks(of(15, 63, 6, 6, 5, 3, 2), 100)
    expect(rows.map((r) => r.blocks.length)).toEqual([1, 1, 3, 2])
    expect(rows[0].blocks[0].amount).toBe(63)
    expect(rows[0].height).toBeGreaterThan(rows[1].height)
    expect(rows.map((r) => r.isLarge)).toEqual([true, true, false, false])
  })
  it('keeps empty ones in rows of their own at the end', () => {
    expect(sizes([80, 5, 5, 5, 5, 0, 0])).toEqual([1, 2, 2, 2])
  })
  it('lets no more than three take a row, and works when none is big', () => {
    expect(sizes([25, 25, 25, 25])).toEqual([1, 1, 1, 1])
    expect(sizes(Array(20).fill(5)).every((n) => n === 3 || n === 2)).toBe(true)
  })
  it('loses none of them', () => {
    for (let n = 0; n < 15; n++) expect(sizes(Array(n).fill(1)).reduce((a, b) => a + b, 0)).toBe(n)
  })
  it('has somewhere to put a month with nothing in it', () => {
    expect(categoryBlocks(of(0, 0), 0).map((r) => r.isLarge)).toEqual([false])
  })
})

it('never calls a real share nothing', () => {
  expect([0, 0.004, 0.146, 1].map(shareLabel)).toEqual(['0%', '<1%', '15%', '100%'])
})
