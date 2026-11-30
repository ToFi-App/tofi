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
  title: string
  blurb: string
  traits: string[]
}

export function pickPersonality(input: PersonalityInput): Personality {
  const { topCategoryName, topCategoryShare, coffeeVisits, weekendShare, keptShare, trips, travelShare } = input
  const pct = (share: number) => `${Math.round(share * 100)}%`

  let base: Omit<Personality, 'traits'>
  if (topCategoryName === 'Food & Drink' && coffeeVisits >= 40) {
    base = { emoji: '🥐', title: 'The Café Regular', blurb: `Food & Drink was your top category, and you grabbed a coffee ${coffeeVisits} times. You know your order.` }
  } else if (trips >= 2 || travelShare >= 0.15) {
    base = {
      emoji: '✈️',
      title: 'The Explorer',
      blurb: trips >= 2 ? `${trips} trips this year. You spent on getting out there, and it shows.` : `Travel took ${pct(travelShare)} of your spending. You spent on getting out there.`,
    }
  } else if (topCategoryName === 'Food & Drink') {
    base = { emoji: '🍜', title: 'The Foodie', blurb: `Food & Drink was your top category, at ${pct(topCategoryShare)} of everything you spent.` }
  } else if (topCategoryName === 'Shopping') {
    base = { emoji: '🛍️', title: 'The Collector', blurb: `Shopping led the way, at ${pct(topCategoryShare)} of your spending. Good taste costs something.` }
  } else if (weekendShare >= 0.45) {
    base = { emoji: '🎉', title: 'The Weekend Spender', blurb: `${pct(weekendShare)} of your spending happened on a Saturday or Sunday. Weekdays are for saving.` }
  } else if (keptShare !== null && keptShare >= 0.2) {
    base = { emoji: '🌱', title: 'The Steady Saver', blurb: `You kept ${pct(keptShare)} of what came in this year. Quietly impressive.` }
  } else {
    base = { emoji: '🧭', title: 'The All-Rounder', blurb: 'No single category ran the show. Your money went a little bit everywhere.' }
  }

  return { ...base, traits: traitsFor(input) }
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
