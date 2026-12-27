/** Repeatable randomness (mulberry32): the same seed gives the same sample data on every launch. */
export function createRandom(seed: number) {
  let state = seed
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    chance: (p: number) => next() < p,
    /** Dollars and cents between the two. */
    money: (min: number, max: number) => cents(min + next() * (max - min)),
    pick: <T,>(items: readonly T[]): T => items[Math.floor(next() * items.length)],
    /** Normally distributed around 0 (Box-Muller). */
    gauss: () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()),
  }
}

export function cents(value: number): number {
  return Math.round(value * 100) / 100
}
