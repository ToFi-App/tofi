/**
 * The recap's "money personality": one playful label from the year's patterns, the card people
 * share. Rules are checked in order and the first that fits wins, so each is a plain, explainable
 * reason ("Food & Drink was your top category…") rather than a score nobody can follow.
 *
 * Every label is a compliment or a shrug, never a judgement: a recap that called someone "The
 * Overspender" would be the last one they opened.
 */

export interface PersonalityInput {
  topCategoryName: string | null
  topCategoryShare: number
  coffeeVisits: number
  weekendShare: number
  keptShare: number | null
  trips: number
  travelShare: number
  purchases: number
}

export interface Personality {
  emoji: string
  /** A second pattern's emoji, worn as a sticker on the main one; null when only one pattern fits. */
  badge: string | null
  title: string
  blurb: string
  traits: string[]
}

type Kind = 'cafe' | 'explorer' | 'foodie' | 'collector' | 'weekend' | 'saver' | 'allRounder'

/** What each personality is called once a second pattern's word sits in front of it. */
const NOUN: Record<Kind, string> = {
  cafe: 'Café Regular',
  explorer: 'Explorer',
  foodie: 'Foodie',
  collector: 'Collector',
  weekend: 'Weekender',
  saver: 'Saver',
  allRounder: 'All-Rounder',
}

export function pickPersonality(input: PersonalityInput): Personality {
  const { topCategoryName, topCategoryShare, coffeeVisits, weekendShare, keptShare, trips, travelShare } = input
  const pct = (share: number) => `${Math.round(share * 100)}%`

  let kind: Kind
  let base: { emoji: string; title: string; blurb: string }
  if (topCategoryName === 'Food & Drink' && coffeeVisits >= 40) {
    kind = 'cafe'
    base = { emoji: '🥐', title: 'The Café Regular', blurb: `Food & Drink was your top category, and you grabbed a coffee ${coffeeVisits} times. You know your order.` }
  } else if (trips >= 2 || travelShare >= 0.15) {
    kind = 'explorer'
    base = {
      emoji: '✈️',
      title: 'The Explorer',
      blurb: trips >= 2 ? `${trips} trips this year. You spent on getting out there, and it shows.` : `Travel took ${pct(travelShare)} of your spending. You spent on getting out there.`,
    }
  } else if (topCategoryName === 'Food & Drink') {
    kind = 'foodie'
    base = { emoji: '🍜', title: 'The Foodie', blurb: `Food & Drink was your top category, at ${pct(topCategoryShare)} of everything you spent.` }
  } else if (topCategoryName === 'Shopping') {
    kind = 'collector'
    base = { emoji: '🛍️', title: 'The Collector', blurb: `Shopping led the way, at ${pct(topCategoryShare)} of your spending. Good taste costs something.` }
  } else if (weekendShare >= 0.45) {
    kind = 'weekend'
    base = { emoji: '🎉', title: 'The Weekend Spender', blurb: `${pct(weekendShare)} of your spending happened on a Saturday or Sunday. Weekdays are for saving.` }
  } else if (keptShare !== null && keptShare >= 0.2) {
    kind = 'saver'
    base = { emoji: '🌱', title: 'The Steady Saver', blurb: `You kept ${pct(keptShare)} of what came in this year. Quietly impressive.` }
  } else {
    kind = 'allRounder'
    base = { emoji: '🧭', title: 'The All-Rounder', blurb: 'No single category ran the show. Your money went a little bit everywhere.' }
  }

  const twist = twistFor(input, kind)
  if (!twist) return { ...base, badge: null, traits: traitsFor(input) }
  return {
    emoji: base.emoji,
    badge: twist.emoji,
    title: `The ${twist.word} ${NOUN[kind]}`,
    blurb: `${base.blurb} ${twist.line}`,
    traits: traitsFor(input),
  }
}

/**
 * A second pattern that also fits, for a two-part name like "The Savvy Foodie". The first that
 * fits wins, and one that only repeats the main personality is skipped.
 */
function twistFor(input: PersonalityInput, kind: Kind): { word: string; emoji: string; line: string } | null {
  const { coffeeVisits, weekendShare, keptShare, trips, travelShare } = input
  const pct = (share: number) => `${Math.round(share * 100)}%`
  if (kind !== 'saver' && keptShare !== null && keptShare >= 0.2) {
    return { word: 'Savvy', emoji: '🌱', line: `And you still kept ${pct(keptShare)} of what came in.` }
  }
  if (kind !== 'explorer' && (trips >= 2 || travelShare >= 0.15)) {
    return { word: 'Jet-Set', emoji: '✈️', line: trips >= 2 ? `Plus ${trips} trips along the way.` : `Plus ${pct(travelShare)} of it on travel.` }
  }
  if (kind !== 'cafe' && coffeeVisits >= 40) {
    return { word: 'Caffeinated', emoji: '☕', line: `All fuelled by ${coffeeVisits} coffees.` }
  }
  if (kind !== 'weekend' && weekendShare >= 0.45) {
    return { word: 'Weekend', emoji: '🎉', line: `Mostly on weekends, too: ${pct(weekendShare)} of it.` }
  }
  return null
}

/** Up to three small facts for the chips under the label. */
function traitsFor({ coffeeVisits, weekendShare, keptShare, trips, purchases }: PersonalityInput): string[] {
  const traits: string[] = []
  if (coffeeVisits >= 10) traits.push(`☕ ${coffeeVisits} coffees`)
  traits.push(weekendShare >= 0.4 ? '🗓️ Weekend spender' : '💼 Weekday spender')
  if (keptShare !== null && keptShare > 0) traits.push(`🎯 Kept ${Math.round(keptShare * 100)}%`)
  if (trips > 0) traits.push(`🧳 ${trips} ${trips === 1 ? 'trip' : 'trips'}`)
  traits.push(`🧾 ${purchases.toLocaleString('en-US')} purchases`)
  return traits.slice(0, 3)
}
