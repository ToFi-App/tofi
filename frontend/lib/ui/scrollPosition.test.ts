import { describe, expect, it, vi } from 'vitest'
import { createScrollPosition } from './scrollPosition'

describe('createScrollPosition', () => {
  it('starts at the top and keeps the latest offset', () => {
    const position = createScrollPosition()
    expect(position.get()).toBe(0)
    position.scrolledTo(120)
    expect(position.get()).toBe(120)
  })

  it('tells followers only when it moves, and not once they leave', () => {
    const position = createScrollPosition()
    const listener = vi.fn()
    const leave = position.subscribe(listener)
    position.scrolledTo(0)
    expect(listener).not.toHaveBeenCalled()
    position.scrolledTo(10)
    position.scrolledTo(10)
    expect(listener).toHaveBeenCalledTimes(1)
    leave()
    position.scrolledTo(20)
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
