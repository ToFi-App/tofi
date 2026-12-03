import { describe, expect, it } from 'vitest'
import { SHARE_IMAGE_HEIGHT, clip, displayWidth, layoutShareImage, wrapText, type ShareRow } from './shareImageLayout'

describe('wrapText', () => {
  it('breaks between words without passing the limit', () => {
    expect(wrapText('Food & Drink was your top category', 12)).toEqual(['Food & Drink', 'was your top', 'category'])
  })
  it('clips a word longer than a line', () => {
    expect(wrapText('Supercalifragilistic', 8)).toEqual(['Superca…'])
  })
})

describe('clip', () => {
  it('leaves short text alone and counts emoji as one character', () => {
    expect(clip('Café · 12×', 10)).toBe('Café · 12×')
    expect(clip('✈️ trips', 20)).toBe('✈️ trips')
  })
})

describe('layoutShareImage', () => {
  const base = {
    year: 2026,
    emoji: '🥐',
    title: 'The Café Regular',
    blurb: 'Food & Drink was your top category, and you grabbed a coffee 212 times. You know your order.',
  }

  it('draws only the values it is given, so masked rows stay masked', () => {
    const layout = layoutShareImage({ ...base, rows: [['Top category', 'Food & Drink', '31%'], ['Spent', '•••••']] })
    const all = layout.texts.map((t) => t.text).join(' ')
    expect(all).toContain('•••••')
    expect(all).not.toMatch(/\$\d/)
  })

  it('fades the name, keeps the number bright, and clips a long name rather than the number', () => {
    const layout = layoutShareImage({ ...base, rows: [['Favourite', 'A very long café name indeed', '48×'], ['Best investment', 'VTI', '+18%']] })
    const count = layout.texts.find((t) => t.text === '48×')!
    const name = layout.texts.find((t) => t.text.startsWith('A very long'))!
    expect(name.text.endsWith('…')).toBe(true)
    expect(name.opacity).toBeLessThan(1)
    expect(count.opacity).toBe(1)
    // Each drawn on its own, the name ending before the number starts.
    expect(name.anchor).toBe('end')
    expect(name.x).toBeLessThan(count.x - displayWidth('48×', 15))
    expect(layout.texts.find((t) => t.text === 'VTI')?.opacity).toBe(0.6)
  })

  it('keeps everything inside the picture with the most rows', () => {
    const rows: ShareRow[] = [['Top category', 'Food & Drink', '31%'], ['Favourite', 'A very long café name indeed', '48×'], ['Best investment', 'VTI', '+18%'], ['Spent', '$18,460']]
    const layout = layoutShareImage({ ...base, rows })
    for (const t of layout.texts) {
      expect(t.y).toBeGreaterThan(0)
      expect(t.y).toBeLessThan(SHARE_IMAGE_HEIGHT)
    }
    // The personality block ends above the first row.
    const blurbBottom = Math.max(...layout.texts.filter((t) => t.font === 'sans' && t.size === 16).map((t) => t.y))
    expect(blurbBottom).toBeLessThan(layout.rules[0])
  })
})
