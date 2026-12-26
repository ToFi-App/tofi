import { useEffect, useRef } from 'react'
import { LogBox, Platform, Settings } from 'react-native'
import { useOpenGroup, useTransactionEditorActions } from '@/components/transactions/TransactionEditorProvider'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { useTransactionGroups } from '@/hooks/useTransactionGroups'
import { setNetWorthScope } from '@/hooks/useNetWorthScope'
import { openScene } from '@/lib/demo/scenes'
import { reportError } from '@/lib/observability/log'

// A dev build's warning bubbles would end up in the pictures.
LogBox.ignoreAllLogs()

// Reanimated regularly hands finished animations back to React and forgets them. A demo launch loads
// everything at once and can freeze a dev build long enough for it to forget one first, which blanks
// Home's Savings rate ring. Without the cleanup, a finished animation simply stays where it ended.
// Required, not imported: an import would type-check the library's own source.
const { PropsRegistryGarbageCollector: cleanup } = require('react-native-reanimated/src/PropsRegistryGarbageCollector') as {
  PropsRegistryGarbageCollector: { registerInterval: () => void; unregisterInterval: () => void }
}
cleanup.unregisterInterval()
cleanup.registerInterval = () => {}

/**
 * Where scripts/screenshots.mjs hands out scenes: a launch argument, which iOS serves through its
 * settings for that launch only. Missing on an ordinary demo launch.
 */
const sceneUrl: string | undefined = Platform.OS === 'ios' ? Settings.get('demoSceneUrl') : undefined

/** Long enough for a screen to arrive and its charts to finish drawing in. */
const SETTLE_MS = 2000
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, SETTLE_MS))

/**
 * Walks the app through the screenshots once there is data to draw. Asking the script for a scene
 * also tells it the last one is on screen: it takes that picture, then answers with the next name,
 * or with nothing when it's done.
 */
export function DemoScene() {
  const { feed, isLoading } = useTransactionFeed()
  const { groups } = useTransactionGroups()
  const { openGroup, openTransaction } = useTransactionEditorActions()
  const { close: closeGroup } = useOpenGroup()
  const started = useRef(false)
  const hasData = !isLoading && feed.length > 0 && groups.length > 0

  useEffect(() => {
    if (!sceneUrl || !hasData || started.current) return
    started.current = true
    const nextScene = async () => (await fetch(sceneUrl)).text()
    void (async () => {
      await settle()
      for (let name = await nextScene(); name; name = await nextScene()) {
        // What the last scene left open.
        closeGroup()
        setNetWorthScope('overview')
        await openScene(name, { openGroup, openTransaction, feed, settle })
        await settle()
      }
    })().catch((err) => reportError('demo-scene', err))
  }, [hasData, feed, openGroup, openTransaction, closeGroup])

  return null
}
