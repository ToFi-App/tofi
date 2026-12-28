import { expect, it } from 'vitest'
import { COUNT_MS, countAt } from './countAt'

it('starts at the old figure and lands exactly on the new one', () => {
  expect(countAt(10.1, 20.37, 0)).toBe(10.1)
  expect(countAt(10.1, 20.37, COUNT_MS)).toBe(20.37)
  expect(countAt(10.1, 20.37, COUNT_MS * 3)).toBe(20.37)
})
it('never passes either end, up or down', () => {
  for (let t = 0; t <= COUNT_MS; t += 50) {
    expect(countAt(-5, 5, t)).toBeGreaterThanOrEqual(-5)
    expect(countAt(5, -5, t)).toBeGreaterThanOrEqual(-5)
    expect(countAt(5, -5, t)).toBeLessThanOrEqual(5)
  }
})
