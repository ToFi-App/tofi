import { describe, expect, it } from 'vitest'
import { fitLine, lineWidth } from './fitLine'

const type = { fontFamily: 'brand', fontSize: 32, lineHeight: 40, letterSpacing: -0.8 }
const plain = { fontSize: 1, letterSpacing: 0 }

describe('lineWidth', () => {
  // Measured from the font's own file, at 1pt.
  it.each([
    ['Your month in color', 9.42],
    ['Transfers don’t count', 10.29],
    ['Count only your share', 10.66],
    ['All your investments', 9.91],
    ['free for 2 weeks', 7.8],
    ['$59.99', 3.38],
    ['+$2,172.29', 4.85],
  ])('is never under the real width of %s, and close to it', (text, real) => {
    const width = lineWidth(text, plain)
    expect(width).toBeGreaterThanOrEqual(real)
    expect(width).toBeLessThan(real * 1.15)
  })
  it('is the longest line’s', () => {
    expect(lineWidth('Your money\nin one place', plain)).toBe(Math.max(lineWidth('Your money', plain), lineWidth('in one place', plain)))
  })
})

describe('fitLine', () => {
  it('leaves a line that fits as it is', () => {
    expect(fitLine('Your month in color', type, 353, 1)).toBe(type)
  })
  it('brings the whole type down together, by no more than it takes', () => {
    const fitted = fitLine('Count only your share', type, 280, 1)
    expect(lineWidth('Count only your share', fitted)).toBeCloseTo(280)
    expect(fitted.lineHeight / fitted.fontSize).toBeCloseTo(type.lineHeight / type.fontSize)
    expect(fitted.fontSize).toBeGreaterThan(24)
  })
  it('allows for larger text set on the phone', () => {
    expect(fitLine('Your month in color', type, 353, 1.5).fontSize * 1.5).toBeLessThan(45)
  })
})
