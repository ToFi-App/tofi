import { describe, expect, it } from 'vitest'
import { arcPath, pointOnCircle } from './arc'

describe('pointOnCircle', () => {
  it('goes clockwise from three o’clock', () => {
    expect(pointOnCircle(10, 10, 5, 0)).toEqual({ x: 15, y: 10 })
    expect(pointOnCircle(10, 10, 5, 90).y).toBeCloseTo(15)
  })
})

describe('arcPath', () => {
  it('takes the long way round past half a turn', () => {
    expect(arcPath(0, 0, 1, 0, 90)).toContain(' 0 0 1 ')
    expect(arcPath(0, 0, 1, 0, 270)).toContain(' 0 1 1 ')
  })
  it('closes a whole turn in two halves, and never goes past one', () => {
    expect(arcPath(0, 0, 1, -90, 270).match(/A/g)).toHaveLength(2)
    expect(arcPath(0, 0, 1, -90, 500)).toBe(arcPath(0, 0, 1, -90, 270))
  })
  it('draws nothing for an empty arc', () => {
    expect(arcPath(0, 0, 1, 40, 40)).toBe('')
  })
})
