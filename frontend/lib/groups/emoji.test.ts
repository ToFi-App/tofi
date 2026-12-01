import { describe, expect, it } from 'vitest'
import { isEmojiIcon, lastEmoji } from './emoji'

describe('lastEmoji', () => {
  it('keeps a plain emoji', () => {
    expect(lastEmoji('🏖️')).toBe('🏖️')
    expect(lastEmoji('🎂')).toBe('🎂')
    expect(lastEmoji('❄️')).toBe('❄️')
  })

  it('keeps the last one when several are typed', () => {
    expect(lastEmoji('🎂🐶')).toBe('🐶')
  })

  it('drops letters and spaces around it', () => {
    expect(lastEmoji('ski ⛷️')).toBe('⛷️')
    expect(lastEmoji('⛷️ trip')).toBe('⛷️')
    expect(lastEmoji('hello')).toBeNull()
    expect(lastEmoji('')).toBeNull()
  })

  it('keeps skin tones, joined sequences and flags whole', () => {
    expect(lastEmoji('👍🏽')).toBe('👍🏽')
    expect(lastEmoji('👨‍👩‍👧')).toBe('👨‍👩‍👧')
    expect(lastEmoji('🏳️‍🌈')).toBe('🏳️‍🌈')
    expect(lastEmoji('🇯🇵')).toBe('🇯🇵')
  })

  it('keeps a keycap but not a bare digit', () => {
    expect(lastEmoji('1️⃣')).toBe('1️⃣')
    expect(lastEmoji('1')).toBeNull()
  })
})

describe('isEmojiIcon', () => {
  it('tells an emoji from no icon or a category slug', () => {
    expect(isEmojiIcon('⛷️')).toBe(true)
    expect(isEmojiIcon(null)).toBe(false)
    expect(isEmojiIcon('travel')).toBe(false)
  })
})
