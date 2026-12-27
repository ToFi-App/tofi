import type { FeedItem } from './resolveFeed'

/** Whether a row's merchant, the bank's own description or its note contains the text, ignoring case. */
export function matchesText(item: FeedItem, text: string): boolean {
  const query = text.trim().toLowerCase()
  return [item.merchantName, item.plaidName, item.note].some((field) => field?.toLowerCase().includes(query))
}

/** The rows a search finds: by the text above, or by the name of their category. All of them for a blank one. */
export function searchFeed(items: FeedItem[], text: string, categoryNameOf: (item: FeedItem) => string): FeedItem[] {
  const query = text.trim().toLowerCase()
  if (!query) return items
  return items.filter((item) => matchesText(item, query) || categoryNameOf(item).toLowerCase().includes(query))
}
