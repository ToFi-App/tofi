/**
 * Colours for the recap's wallet, for cards people will recognise by name: a Venture X in dark
 * graphite, an Amex Gold in gold, a Platinum in silver. Our own plain faces in roughly the card's
 * colours, not the issuer's card art — Plaid sends no picture of the card, only its name. Any card
 * not listed keeps the wallet's own colour for its place.
 *
 * Matched on the account's name and its bank's together, since some accounts carry only one
 * ("Gold Card" from American Express). First match wins, so the more specific names come first.
 */
export interface CardFaceColors {
  /** The face's gradient, top-left to bottom-right. */
  colors: readonly [string, string]
  /** Text on the face: the number and the name. */
  ink: string
  /** The card's bar in the list under the wallet, on the dark background. */
  bar: string
}

const DARK_INK = '#1F2937'
const LIGHT_INK = '#FFFFFF'

const KNOWN: [RegExp, CardFaceColors][] = [
  [/venture ?x/i, { colors: ['#4B5160', '#15171C'], ink: LIGHT_INK, bar: '#A1A7B3' }],
  [/venture/i, { colors: ['#2F4A6E', '#16263F'], ink: LIGHT_INK, bar: '#7CA3D6' }],
  [/savor/i, { colors: ['#8A4B3A', '#4A2219'], ink: LIGHT_INK, bar: '#D08B72' }],
  [/quicksilver/i, { colors: ['#D4D8DE', '#8E949D'], ink: DARK_INK, bar: '#C4C9D0' }],
  [/(amex|american express).*gold|gold.*(amex|american express)/i, { colors: ['#EBCB7F', '#B98D3E'], ink: '#3A2A10', bar: '#E5C278' }],
  [/(amex|american express).*platinum|platinum.*(amex|american express)/i, { colors: ['#EEF0F3', '#A9AEB6'], ink: DARK_INK, bar: '#D6D9DE' }],
  [/(amex|american express).*green|green.*(amex|american express)/i, { colors: ['#7FAF92', '#3E6B53'], ink: LIGHT_INK, bar: '#8FC0A3' }],
  [/blue cash|blue business/i, { colors: ['#4F8DF5', '#1E40AF'], ink: LIGHT_INK, bar: '#7FAEFA' }],
  [/sapphire reserve/i, { colors: ['#24324F', '#0B1220'], ink: LIGHT_INK, bar: '#7B93C4' }],
  [/sapphire/i, { colors: ['#3463B8', '#173B7D'], ink: LIGHT_INK, bar: '#7EA4E6' }],
  [/freedom unlimited/i, { colors: ['#2D4E8A', '#132B57'], ink: LIGHT_INK, bar: '#6F94D6' }],
  [/freedom/i, { colors: ['#4A90E2', '#1F5FB8'], ink: LIGHT_INK, bar: '#7FB2EE' }],
  [/apple card/i, { colors: ['#FFFFFF', '#E3E5E8'], ink: DARK_INK, bar: '#E5E7EB' }],
  [/discover/i, { colors: ['#F59A3C', '#D4571C'], ink: LIGHT_INK, bar: '#F7A65A' }],
  [/bilt/i, { colors: ['#2A2A2A', '#050505'], ink: LIGHT_INK, bar: '#BDBDBD' }],
  [/double cash/i, { colors: ['#6E9CC4', '#2E5C86'], ink: LIGHT_INK, bar: '#8FB6D9' }],
]

export function knownCardFace(name: string, institutionName: string | null): CardFaceColors | null {
  const text = `${name} ${institutionName ?? ''}`
  for (const [pattern, face] of KNOWN) if (pattern.test(text)) return face
  return null
}
