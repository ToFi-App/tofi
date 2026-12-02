import { describe, expect, it } from 'vitest'
import { knownCardFace } from './cardFaces'

describe('knownCardFace', () => {
  it('recognises cards by their name and their bank’s', () => {
    expect(knownCardFace('Venture X', 'Capital One')?.colors[1]).toBe('#15171C')
    expect(knownCardFace('Gold Card', 'American Express')?.bar).toBe('#E5C278')
    expect(knownCardFace('Platinum Card®', 'American Express')?.ink).toBe('#1F2937')
    expect(knownCardFace('Apple Card', 'Apple')?.colors[0]).toBe('#FFFFFF')
    expect(knownCardFace('Discover it Cash Back', 'Discover')?.bar).toBe('#F7A65A')
  })

  it('tells the more specific name from the general one', () => {
    expect(knownCardFace('Venture X Rewards', 'Capital One')).not.toEqual(knownCardFace('Venture Rewards', 'Capital One'))
    expect(knownCardFace('Sapphire Reserve', 'Chase')).not.toEqual(knownCardFace('Sapphire Preferred', 'Chase'))
    expect(knownCardFace('Freedom Unlimited', 'Chase')?.colors[1]).toBe('#132B57')
    expect(knownCardFace('Freedom Flex', 'Chase')?.colors[1]).toBe('#1F5FB8')
  })

  it('leaves everything else to the wallet’s own colours', () => {
    expect(knownCardFace('Adv Plus Banking', 'Bank of America')).toBeNull()
    expect(knownCardFace('Gold Rewards', 'Some Credit Union')).toBeNull()
  })
})
