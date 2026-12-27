import { router, type Href } from 'expo-router'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import { setNetWorthScope } from '@/hooks/useNetWorthScope'
import { demoId } from '@/lib/sampleData/ids'

interface SceneActions {
  openGroup: (groupId: string) => void
  openTransaction: (item: FeedItem) => void
  feed: FeedItem[]
  /** Lets the last step finish moving before the next one. */
  settle: () => Promise<void>
}

/**
 * The screens `npm run screenshots` takes, in order. The names are the file names too, and the
 * script reads them from here: a new line is a new screenshot.
 */
export const SCENES: Record<string, (actions: SceneActions) => void | Promise<void>> = {
  '01-home': () => router.navigate('/'),
  '02-budgets': () => router.navigate('/budgets'),
  '03-calendar': () => router.navigate('/calendar'),
  '04-group': async ({ openGroup, settle }) => {
    router.navigate('/calendar')
    await settle()
    openGroup(demoId(7, 1))
  },
  '05-net-worth': () => router.navigate('/net-worth'),
  '06-investments': () => {
    setNetWorthScope('investments')
    router.navigate('/net-worth')
  },
  '07-holding': async ({ settle }) => {
    setNetWorthScope('investments')
    router.navigate('/net-worth')
    await settle()
    router.push({ pathname: '/(tabs)/net-worth/holding', params: { securityId: 'demo-security-ORCD', accountId: '' } })
  },
  '08-payback': async ({ openTransaction, feed, settle }) => {
    router.navigate('/calendar')
    await settle()
    // The dinner friends paid back: the newest such expense, ahead of the trip's hotel.
    const dinner = feed.find((item) => item.reimbursedAmount !== null)
    if (dinner) openTransaction(dinner)
  },
}

/** Opens a named scene, or any page of the app by its address (`/settings`). */
export function openScene(name: string, actions: SceneActions): void | Promise<void> {
  if (name.startsWith('/')) return router.navigate(name as Href)
  const open = SCENES[name]
  if (!open) throw new Error(`No demo scene named ${name}`)
  return open(actions)
}
