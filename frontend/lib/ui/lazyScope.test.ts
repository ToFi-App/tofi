import { describe, expect, it, vi } from 'vitest'
import { createLazyScope, isNearScreen } from './lazyScope'

describe('isNearScreen', () => {
  const screen = 800
  it('takes in what is on screen and one screen either side', () => {
    expect(isNearScreen(100, 20, screen)).toBe(true)
    expect(isNearScreen(1500, 20, screen)).toBe(true)
    expect(isNearScreen(-700, 20, screen)).toBe(true)
    expect(isNearScreen(1700, 20, screen)).toBe(false)
    expect(isNearScreen(-900, 20, screen)).toBe(false)
  })
  it('loads an image it cannot measure', () => {
    expect(isNearScreen(NaN, NaN, screen)).toBe(true)
  })
})

describe('createLazyScope', () => {
  it('re-checks as the scroll covers ground, not on every event', () => {
    const scope = createLazyScope()
    const check = vi.fn()
    scope.add(check)
    for (let y = 0; y <= 450; y += 10) scope.scrolledTo(y)
    expect(check).toHaveBeenCalledTimes(2)
  })
  it('stops asking an image that has loaded, even one that leaves mid-check', () => {
    const scope = createLazyScope()
    const later = vi.fn()
    const remove = scope.add(() => remove())
    scope.add(later)
    scope.checkAll()
    scope.checkAll()
    expect(later).toHaveBeenCalledTimes(2)
  })
})
