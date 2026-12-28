import type { ReactNode } from 'react'
import { LiveScope } from '@/components/visualizations/LiveDot'
import { CHART_END_Y } from '@/components/networth/chartLayout'
import { useNetWorthScope, type NetWorthScope } from '@/hooks/useNetWorthScope'
import type { ScrollPosition } from '@/lib/ui/scrollPosition'

/**
 * Around one of Net Worth's two views: its chart's dot is live only while that view is the one showing and its chart is on
 * screen. Both stay mounted side by side, so without this the hidden one's would ripple on unseen.
 */
export function ViewLiveScope({ view, position, children }: { view: NetWorthScope; position: ScrollPosition; children: ReactNode }) {
  const [scope] = useNetWorthScope()
  return (
    <LiveScope isShown={scope === view} position={position} until={CHART_END_Y}>
      {children}
    </LiveScope>
  )
}
