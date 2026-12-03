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
    const p = pickPersonality(base)
    expect(p.title).toBe('The All-Rounder')
    expect(p.badge).toBeNull()
  })

  it('names a food lead that still kept 20% the Savvy Foodie', () => {
    const p = pickPersonality({ ...base, topCategoryName: 'Food & Drink', topCategoryShare: 0.31, keptShare: 0.24 })
    expect(p.title).toBe('The Savvy Foodie')
    expect(p.emoji).toBe('🍜')
    expect(p.badge).toBe('🌱')
    expect(p.blurb).toBe('Food & Drink was your top category, at 31% of everything you spent. And you still kept 24% of what came in.')
  })

  it('gives the second pattern that fits, skipping one that repeats the main personality', () => {
    expect(pickPersonality({ ...base, keptShare: 0.3, trips: 3 }).title).toBe('The Savvy Explorer')
    expect(pickPersonality({ ...base, keptShare: 0.3, coffeeVisits: 55 }).title).toBe('The Caffeinated Saver')
    expect(pickPersonality({ ...base, topCategoryName: 'Shopping', weekendShare: 0.5 }).title).toBe('The Weekend Collector')
    expect(pickPersonality({ ...base, weekendShare: 0.5, travelShare: 0.2 }).title).toBe('The Weekend Explorer')
    expect(pickPersonality({ ...base, weekendShare: 0.5, keptShare: 0.25 }).title).toBe('The Savvy Weekender')
    expect(pickPersonality({ ...base, keptShare: 0.25 }).title).toBe('The Steady Saver')
  })

  it('never gives more than three traits', () => {
    const p = pickPersonality({ ...base, coffeeVisits: 20, weekendShare: 0.5, keptShare: 0.3, trips: 2 })
    expect(p.traits).toHaveLength(3)
  })
})
