import type { Ionicons } from '@expo/vector-icons'

/**
 * The What's New sheet's content, one entry per release worth announcing — newest first.
 *
 * To announce a release, add an entry at the top with a new `id`. Everyone who has dismissed an
 * older entry sees the sheet once on their next launch; closing it records the id, so it stays
 * gone until the next entry is added. Releases with nothing to announce get no entry.
 *
 * Keep each entry to about three items, each with a short title and one short line: the sheet
 * has no scrolling by design.
 *
 * `id` is any string that's new (the version it ships in reads best). It's deliberately not read
 * from the binary's version: an over-the-air update can ship a feature without changing it.
 */
export type WhatsNewItem = {
  icon: React.ComponentProps<typeof Ionicons>['name']
  title: string
  subtitle: string
}

export type WhatsNewRelease = {
  id: string
  items: WhatsNewItem[]
}

export const WHATS_NEW_RELEASES: WhatsNewRelease[] = [
  {
    // Ships as an over-the-air update on the 1.0.6 binary, so it can't reuse that id.
    id: '1.0.6-calendar',
    items: [{ icon: 'calendar-outline', title: 'Calendar colors', subtitle: 'Color days by net in Settings.' }],
  },
  {
    id: '1.0.6',
    items: [{ icon: 'lock-closed-outline', title: 'App lock', subtitle: 'Turn it on in Settings.' }],
  },
  {
    id: '1.0.5',
    items: [
      { icon: 'albums-outline', title: 'Transaction groups', subtitle: "Keep a trip's spending together." },
      { icon: 'options-outline', title: 'Calendar filters', subtitle: 'See one category or account.' },
      { icon: 'swap-horizontal-outline', title: 'Swipe between views', subtitle: 'Move across Home and Net Worth.' },
    ],
  },
]
