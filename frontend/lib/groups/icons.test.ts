import { describe, expect, it } from 'vitest'
import { GROUP_ICONS, groupIonicon } from './icons'

describe('groupIonicon', () => {
  it('reads a stored group icon back to its Ionicon', () => {
    expect(groupIonicon('ion:airplane')).toBe('airplane')
    expect(groupIonicon('ion:musical-notes')).toBe('musical-notes')
  })

  it('is null for no icon, a category slug, or an unknown value', () => {
    expect(groupIonicon(null)).toBeNull()
    expect(groupIonicon('home')).toBeNull()
    expect(groupIonicon('ion:not-a-real-icon')).toBeNull()
  })

  it('stores every icon with the ion: prefix and no repeats', () => {
    const values = GROUP_ICONS.map((i) => i.value)
    expect(values.every((v) => v.startsWith('ion:'))).toBe(true)
    expect(new Set(values).size).toBe(values.length)
  })
})
