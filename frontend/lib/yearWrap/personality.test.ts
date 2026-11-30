import { describe, expect, it } from 'vitest'
import { pickPersonality, type PersonalityInput } from './personality'

const base: PersonalityInput = {
  topCategoryName: 'Bills & Utilities',
  topCategoryShare: 0.3,
  coffeeVisits: 0,
  weekendShare: 0.2,
  keptShare: null,
  trips: 0,
  travelShare: 0,
  purchases: 400,
}

describe('pickPersonality', () => {
  it('calls a coffee-heavy food spender the Café Regular', () => {
    const p = pickPersonality({ ...base, topCategoryName: 'Food & Drink', coffeeVisits: 142 })
    expect(p.title).toBe('The Café Regular')
    expect(p.traits[0]).toBe('☕ 142 coffees')
  })

  it('checks the rules in order: trips beat a food lead without the coffee', () => {
    expect(pickPersonality({ ...base, topCategoryName: 'Food & Drink', trips: 3 }).title).toBe('The Explorer')
    expect(pickPersonality({ ...base, topCategoryName: 'Food & Drink' }).title).toBe('The Foodie')
  })

  it('falls back to the All-Rounder', () => {
    expect(pickPersonality(base).title).toBe('The All-Rounder')
  })

  it('never gives more than three traits', () => {
    const p = pickPersonality({ ...base, coffeeVisits: 20, weekendShare: 0.5, keptShare: 0.3, trips: 2 })
    expect(p.traits).toHaveLength(3)
  })
})
