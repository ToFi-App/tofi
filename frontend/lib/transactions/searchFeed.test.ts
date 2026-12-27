import { describe, expect, it } from 'vitest'
import type { FeedItem } from './resolveFeed'
import { searchFeed } from './searchFeed'

const row = (id: string, fields: Partial<FeedItem>) =>
  ({ id, merchantName: '', plaidName: null, note: null, categoryId: null, ...fields }) as FeedItem

const rows = [
  row('coffee', { merchantName: 'Corner Coffee', categoryId: 'dining' }),
  row('noted', { merchantName: 'Transfer', note: 'Coffee with Sam' }),
  row('bank-text', { merchantName: 'Shop', plaidName: 'SQ *COFFEE BAR' }),
  row('dinner', { merchantName: 'Noodle House', categoryId: 'dining' }),
]
const nameOf = (item: FeedItem) => (item.categoryId === 'dining' ? 'Dining' : 'Uncategorized')
const found = (text: string) => searchFeed(rows, text, nameOf).map((item) => item.id)

describe('searchFeed', () => {
  it('returns the same array for a blank search', () => {
    expect(searchFeed(rows, '  ', nameOf)).toBe(rows)
  })

  it('finds a row by merchant, note or the bank’s description, ignoring case', () => {
    expect(found('coffee')).toEqual(['coffee', 'noted', 'bank-text'])
  })

  it('finds rows by their category', () => {
    expect(found('dining')).toEqual(['coffee', 'dinner'])
  })

  it('ignores spaces around the text', () => {
    expect(found(' noodle ')).toEqual(['dinner'])
  })
})
