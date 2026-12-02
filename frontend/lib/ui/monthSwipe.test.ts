import { describe, expect, it } from 'vitest'
import { monthSwipeStep } from './monthSwipe'

const width = 400

describe('monthSwipeStep', () => {
  it('turns to the next month on a long drag left', () => {
    expect(monthSwipeStep({ translationX: -150, velocityX: 0, width })).toBe(1)
  })

  it('turns to the previous month on a long drag right', () => {
    expect(monthSwipeStep({ translationX: 150, velocityX: 0, width })).toBe(-1)
  })

  // A flick counts too, so turning a month never needs a drag across the whole card.
  it('turns on a short fast flick', () => {
    expect(monthSwipeStep({ translationX: -30, velocityX: -900, width })).toBe(1)
    expect(monthSwipeStep({ translationX: 30, velocityX: 900, width })).toBe(-1)
  })

  it('springs back on a short slow drag', () => {
    expect(monthSwipeStep({ translationX: -60, velocityX: -100, width })).toBe(0)
  })

  // Dragged out, then flicked back: a change of mind, not a swipe to the other month.
  it('springs back when the flick runs against the drag', () => {
    expect(monthSwipeStep({ translationX: -60, velocityX: 900, width })).toBe(0)
  })

  it('stays put without movement', () => {
    expect(monthSwipeStep({ translationX: 0, velocityX: 0, width })).toBe(0)
  })
})
