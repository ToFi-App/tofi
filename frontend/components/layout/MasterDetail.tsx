import { createContext, useContext, useEffect, useState, type ComponentProps, type ReactElement, type ReactNode, type Ref } from 'react'
import { ScrollView, StyleSheet, Text, View, type RefreshControlProps, type ScrollViewInstance } from 'react-native'
import { Stack, useIsFocused, useRouter } from 'expo-router'
import { colors, pageBackdrop } from '@/constants/theme'
import { TransactionEditorErrorBanner } from '@/components/transactions/TransactionEditorProvider'
import { useDuoLayout } from '@/hooks/useDuoLayout'
import { shownDetail } from '@/lib/layout/duoPanes'

/** Every pane's side padding, before the safe area. */
export const GUTTER = 20

interface PaneSpace {
  top: number
  bottom: number
  left: number
  right: number
  /** The pane is a wide single one, with room for four tiles across. */
  roomy: boolean
}

const PaneContext = createContext<PaneSpace>({ top: 8, bottom: 24, left: GUTTER, right: GUTTER, roomy: false })

/** The room the pane around this leaves at its edges, for content that runs edge to edge itself. */
export const usePane = () => useContext(PaneContext)

/**
 * One scrolling pane. iOS insets it for the header and tab bar wherever it has put them; what's in it
 * pads itself with usePane, so a hero can run edge to edge under the side bar.
 */
export function Pane({
  children,
  left,
  right,
  scrollRef,
  refreshControl,
  scrollEnabled,
}: {
  children: ReactNode
  left: number
  right: number
  scrollRef?: Ref<ScrollViewInstance>
  refreshControl?: ReactElement<RefreshControlProps>
  scrollEnabled?: boolean
}) {
  const { top, bottom, roomy } = useDuoLayout()
  return (
    <PaneContext.Provider value={{ top, bottom, left, right, roomy }}>
      <ScrollView
        ref={scrollRef as ComponentProps<typeof ScrollView>['ref']}
        style={{ flex: 1, backgroundColor: pageBackdrop.stops[0] }}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={refreshControl}
        scrollEnabled={scrollEnabled}
      >
        {children}
      </ScrollView>
    </PaneContext.Provider>
  )
}

/** A detail's content, padded clear of the pane's edges. */
export function DetailBody({ children, gap = 20 }: { children: ReactNode; gap?: number }) {
  const pane = usePane()
  return (
    <View style={{ paddingTop: pane.top, paddingBottom: pane.bottom, paddingLeft: pane.left, paddingRight: pane.right, gap }}>
      {children}
    </View>
  )
}

export type DetailTab = 'home' | 'accounts' | 'details' | 'budgets' | 'settings'

interface MasterDetailProps {
  tab: DetailTab
  /** The item in the address, on the tab's [id] page; absent on its index. */
  routeId?: string
  /** What the detail pane shows before anything is picked; null when the tab is empty. */
  defaultId: string | null
  /** Whether an item still exists. One that's gone gives way to defaultId. */
  exists: (id: string) => boolean
  renderList: (selectedId: string | null, select: (id: string) => void) => ReactNode
  renderDetail: (id: string) => ReactNode
  /** Said in the detail's place when there is nothing to show. */
  emptyDetail: string
  listRef?: Ref<ScrollViewInstance>
  refreshControl?: ReactElement<RefreshControlProps>
  /** Off while a row is being dragged. */
  listScrollEnabled?: boolean
}

/**
 * A tab as a list and the detail of what's picked in it. Both `<tab>/index` and `<tab>/[id]` render
 * this. With room for two panes either page shows both, split down the middle, on iPhone Duo's hinge;
 * without, index is the list and [id] the detail. So the selection survives folding and unfolding in
 * both directions, whichever page was open.
 */
export function MasterDetail({
  tab,
  routeId,
  defaultId,
  exists,
  renderList,
  renderDetail,
  emptyDetail,
  listRef,
  refreshControl,
  listScrollEnabled,
}: MasterDetailProps) {
  const router = useRouter()
  const isFocused = useIsFocused()
  const { twoPane, left, right } = useDuoLayout()
  const [picked, setPicked] = useState<string | null>(null)

  // The tab's first item, held from when it was first shown: lists are sorted by figures that change,
  // and what's being read must not give way to another because it moved down the list.
  const [heldDefault, setHeldDefault] = useState<string | null>(null)
  const fallback = heldDefault !== null && exists(heldDefault) ? heldDefault : defaultId
  if (fallback !== heldDefault) setHeldDefault(fallback)

  const asked = routeId ?? picked
  // On its own page a missing item says so, rather than quietly showing another in its place.
  const detailId = shownDetail(asked, twoPane ? fallback : null, exists)

  const push = (id: string) => router.push({ pathname: `/(tabs)/${tab}/[id]`, params: { id } })

  // Folded with something picked: the detail pane becomes the detail page. Only the tab on screen
  // does it — the others stay mounted, and one pushing in the background would take over the stack.
  // They catch up when they're next opened.
  useEffect(() => {
    if (twoPane || routeId || picked === null || !isFocused) return
    setPicked(null)
    if (exists(picked)) push(picked)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [twoPane, routeId, picked, isFocused])

  // The item in the address has gone, as when the month changes, and another shows in its place: the
  // address follows, so folding opens the one on screen.
  useEffect(() => {
    if (!twoPane || !routeId || !isFocused || detailId === null || detailId === routeId) return
    router.setParams({ id: detailId })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [twoPane, routeId, isFocused, detailId])

  const select = (next: string) => {
    if (!twoPane) push(next)
    else if (routeId) router.setParams({ id: next })
    else setPicked(next)
  }

  const list = (padRight: number) => (
    <Pane
      key="list"
      left={GUTTER + left}
      right={GUTTER + padRight}
      scrollRef={listRef}
      refreshControl={refreshControl}
      scrollEnabled={listScrollEnabled}
    >
      {renderList(twoPane ? detailId : null, select)}
    </Pane>
  )

  const detail = (padLeft: number) => {
    if (detailId === null) {
      return (
        <View key="detail" className="flex-1 items-center justify-center px-8">
          <Text className="text-center font-sans text-base text-textPrimary">{emptyDetail}</Text>
        </View>
      )
    }
    // Keyed by item, so each opens at its own top rather than where the last was scrolled to.
    return (
      <Pane key={`detail-${detailId}`} left={GUTTER + padLeft} right={GUTTER + right}>
        <DetailErrorBanner />
        {renderDetail(detailId)}
      </Pane>
    )
  }

  return (
    <>
      {routeId ? <Stack.Screen options={{ headerBackVisible: !twoPane, gestureEnabled: !twoPane }} /> : null}
      {/* One tree however many panes it has, so the pane that stays keeps its scroll position and
          anything half typed when the phone folds. */}
      <View style={styles.row}>
        {twoPane || !routeId ? (
          <View key="list" style={styles.pane}>
            {list(twoPane ? 0 : right)}
          </View>
        ) : null}
        {twoPane || routeId ? (
          <View key="detail" style={[styles.pane, twoPane ? styles.divider : null]}>
            {detail(twoPane ? 0 : left)}
          </View>
        ) : null}
      </View>
    </>
  )
}

/** A failed save from the transaction sheets, over the rows it was made from. */
function DetailErrorBanner() {
  const pane = usePane()
  return (
    <View style={{ paddingLeft: pane.left, paddingRight: pane.right }}>
      <TransactionEditorErrorBanner />
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  // Equal halves put the seam on the hinge.
  pane: { flex: 1, flexBasis: 0, minWidth: 0 },
  divider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.borderStrong },
})
