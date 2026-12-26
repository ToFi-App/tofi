import { describe, expect, it } from 'vitest'
import { isWinter } from './winter'

describe('isWinter', () => {
  it('starts on December 1 and ends with February', () => {
    expect(isWinter(new Date(2026, 10, 30))).toBe(false)
    expect(isWinter(new Date(2026, 11, 1))).toBe(true)
    expect(isWinter(new Date(2027, 0, 15))).toBe(true)
    expect(isWinter(new Date(2028, 1, 29))).toBe(true)
    expect(isWinter(new Date(2027, 2, 1))).toBe(false)
  })
})
