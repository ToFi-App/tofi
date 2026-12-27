/** A readable, repeatable UUID: the rows the server would name with one keep the shape. */
export function demoId(kind: number, n: number): string {
  return `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`
}

export const TIDEWELL = 'demo-item-tidewell'
export const MARLOWE = 'demo-item-marlowe'
export const NORTHLIGHT = 'demo-item-northlight'

export const CHECKING = 'demo-checking'
export const SAVINGS = 'demo-savings'
export const CARD = 'demo-card'
export const BROKERAGE = 'demo-brokerage'
export const ROTH = 'demo-roth'
