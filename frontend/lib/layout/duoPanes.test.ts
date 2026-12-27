import { describe, expect, it } from 'vitest'
import { duoPanes, shownDetail } from './duoPanes'

describe('duoPanes', () => {
  it('shows two panes in a wide, tall-enough window', () => {
    expect(duoPanes(1000, 700)).toEqual({ twoPane: true, roomy: false })
  })

  it('keeps one roomy pane when that window is held upright', () => {
    expect(duoPanes(700, 1000)).toEqual({ twoPane: false, roomy: true })
  })

  it('treats an ordinary iPhone as one pane, either way up', () => {
    expect(duoPanes(402, 874)).toEqual({ twoPane: false, roomy: false })
    expect(duoPanes(874, 402)).toEqual({ twoPane: false, roomy: false })
  })

  it('treats half of a Split View as one pane', () => {
    expect(duoPanes(490, 700)).toEqual({ twoPane: false, roomy: false })
  })
})

describe('shownDetail', () => {
  const exists = (id: string) => id === 'a' || id === 'b'

  it('shows what was asked for', () => {
    expect(shownDetail('b', 'a', exists)).toBe('b')
  })

  it('falls back once the item is gone, or before one is picked', () => {
    expect(shownDetail('deleted', 'a', exists)).toBe('a')
    expect(shownDetail(null, 'a', exists)).toBe('a')
  })

  it('shows nothing in an empty tab', () => {
    expect(shownDetail(null, null, exists)).toBeNull()
  })
})
