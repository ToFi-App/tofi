import { useEffect, useRef, useState } from 'react'
import { useFeatureFlag } from '@/lib/featureFlags/useFeatureFlag'
import { reportError } from '@/lib/observability/log'
import { YEAR_WRAP_FLAG } from '@/lib/yearWrap/flag'
import { announceYearWrap, markYearWrapSeen, useYearWrapNotificationTaps, useYearWrapOpenRequests } from '@/lib/yearWrap/announce'
import { YearWrapStory } from './YearWrapStory'

/**
 * Where the year-end recap is shown from, once for the whole tab tree, so its notification can
 * open it on whichever tab the app was left on. The Home banner asks it to open, as does a tap on
 * the notification (requestYearWrapOpen).
 *
 * While the app is open it also keeps the announcement in line with the `year-wrap` flag: the
 * notification once the flag comes on, the badge until the recap is opened, and the badge off
 * again if the flag goes off. The background wake does the same with the app closed.
 */
export function YearWrapHost() {
  const enabled = useFeatureFlag(YEAR_WRAP_FLAG)
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled
  const [open, setOpen] = useState(false)

  useEffect(() => {
    announceYearWrap(enabled).catch((err) => reportError('year-wrap-announce', err))
  }, [enabled])

  useYearWrapNotificationTaps()
  // A request while the flag is off (a notification tapped after the recap was switched off) is
  // dropped: there's no recap to show.
  useYearWrapOpenRequests(() => {
    if (enabledRef.current) setOpen(true)
  })

  useEffect(() => {
    if (open) markYearWrapSeen().catch((err) => reportError('year-wrap-seen', err))
  }, [open])

  return <YearWrapStory visible={open} onClose={() => setOpen(false)} />
}
