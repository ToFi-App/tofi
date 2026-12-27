import { useRef } from 'react'
import { Redirect, usePathname } from 'expo-router'
import { NativeTabs } from 'expo-router/native-tabs'
import { isLiquidGlassAvailable } from 'expo-glass-effect'
import { demo } from '@/lib/demo'
import { useSession } from '@/lib/supabase/auth'
import { useBudgetAlerts } from '@/hooks/useBudgetAlerts'
import { usePushTokenRegistration } from '@/hooks/usePushTokenRegistration'
import { TransactionFeedProvider } from '@/components/transactions/TransactionFeedProvider'
import { AccountMarksProvider } from '@/hooks/useAccountMarks'
import { TransactionEditorProvider } from '@/components/transactions/TransactionEditorProvider'
import { AppGroupSheet } from '@/components/groups/GroupSheet'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { colors } from '@/constants/theme'
import { FloatingTabs } from '@/components/navigation/FloatingTabs'
import { requestHomeTop } from '@/hooks/useHomeTabReselect'
import { haptics } from '@/lib/ui/haptics'
import { WhatsNewSheet } from '@/components/whatsNew/WhatsNewSheet'

// Opens the screen `npm run screenshots` asked for. Behind __DEV__ like lib/demo, and for the same reason.
const DemoScene =
  __DEV__ && demo ? (require('@/components/demo/DemoScene') as typeof import('@/components/demo/DemoScene')).DemoScene : null

// Rendered (not called) inside the authed layout so its data hooks never run logged-out.
function BudgetAlertWatcher() {
  useBudgetAlerts()
  return null
}

// Gives the backend this phone's push address once notifications are allowed (never prompts).
function PushTokenWatcher({ userId }: { userId: string }) {
  usePushTokenRegistration(userId)
  return null
}

/**
 * The editor and the sheet host, both mounted once for the whole tab tree.
 *
 * A component of its own because the editor needs the feed, which only exists inside
 * TransactionFeedProvider — and the host has to sit below the feed for the same reason a layer's
 * content can read it. TransactionEditorProvider mounts the host itself, so the ordering the
 * layers depend on lives in one file rather than being spelled out again here.
 *
 * The editor used to be mounted inside AccountDetailSheet and CategoryDetailSheet, which put the
 * edit sheet's Modal inside the subtree of the sheet that opened it. On iOS that nesting made touch
 * delivery unrecoverable; presenting the two as siblings instead makes them fight for the screen.
 * One host with stacked layers is the only arrangement that avoids both, and it requires the editor
 * to live above it.
 */
function AuthedShell({ children }: { children: React.ReactNode }) {
  const { feed } = useTransactionFeed()

  // The group sheet sits beside the screens, inside the host, so a group pill on any screen — or on
  // the transaction sheet — can open it.
  return (
    <TransactionEditorProvider feed={feed}>
      {children}
      <AppGroupSheet />
      {DemoScene ? <DemoScene /> : null}
    </TransactionEditorProvider>
  )
}

const { Trigger } = NativeTabs

/**
 * Whether the system tab bar is the floating Liquid Glass one (iOS 26 and later). Before that the
 * system bar is a solid strip that can't float, so FloatingTabs draws a capsule to match instead.
 * Fixed for the life of the process, since it depends on the OS and the SDK the binary was built with.
 */
const HAS_LIQUID_GLASS = isLiquidGlassAvailable()

/** The five tabs, in order: an SF Symbol each for the system bar, an Ionicon for the drawn one. */
const TABS = [
  // Where the money goes this month, by category.
  { name: 'home', label: 'Home', sf: { default: 'house', selected: 'house.fill' }, icon: 'home' },
  // What there is: every account, the net worth they add up to, and the invested part of it.
  { name: 'accounts', label: 'Accounts', sf: { default: 'wallet.bifold', selected: 'wallet.bifold.fill' }, icon: 'wallet' },
  // The month transaction by transaction, with the calendar behind its header button.
  { name: 'details', label: 'Details', sf: 'list.bullet', icon: 'list' },
  { name: 'budgets', label: 'Budgets', sf: { default: 'chart.pie', selected: 'chart.pie.fill' }, icon: 'pie-chart' },
  { name: 'settings', label: 'Settings', sf: { default: 'gearshape', selected: 'gearshape.fill' }, icon: 'settings' },
] as const

export default function TabsLayout() {
  const { session, isLoading } = useSession()
  const pathname = usePathname()
  // The tab on screen, kept by each tab's focus event. NativeTabs emits tabPress for a re-tap of
  // the current tab as well as a switch, and only a switch should tick.
  const focusedTab = useRef<string | null>(null)

  if (isLoading) return <LoadingScreen />
  if (!session) return <Redirect href="/(auth)/login" />

  // Home tapped again while it's showing goes back to its top. From another tab the path is that
  // tab's, so it returns to Home as it was left.
  const onReselect = (name: string) => {
    if (name === 'home' && pathname === '/home') requestHomeTop()
  }

  // The provider wraps the watcher as well as the screens: it is a feed consumer too, and one
  // of the six independent copies of the feed this replaced.
  // Outermost, above the feed and therefore above the sheet host: sheet layers render inside the
  // host rather than where they were written, so anything they read has to be resolvable from
  // there. Every transaction row reads this.
  return (
    <AccountMarksProvider>
    <TransactionFeedProvider>
      {demo ? null : <BudgetAlertWatcher />}
      {demo ? null : <PushTokenWatcher userId={session.user.id} />}
      <WhatsNewSheet />
      <AuthedShell>
      {/* On iOS 26 and later, NativeTabs: the system UITabBarController, built against the iOS 26
          SDK the floating Liquid Glass bar. The bar sits over screen content, so each tab's main
          ScrollView sets contentInsetAdjustmentBehavior to inset for it, and anything pinned to the
          bottom offsets by useSafeAreaInsets().bottom. On iPhone Duo iOS moves the bar, and each
          stack's header buttons, into the vertical bar at the side. Before iOS 26 the system bar can't float, so
          FloatingTabs draws a matching capsule instead, with the screens ending above it.

          disableTransparentOnScrollEdge stays as a guard: on iOS 17/18 the system bar goes fully
          transparent whenever it believes its screen's list is scrolled to the bottom; iOS 26's
          glass bar has no transparent edge state, so it is unaffected. */}
      {HAS_LIQUID_GLASS ? (
      <NativeTabs
        tintColor={colors.primary}
        // Stays a tab bar on wide screens, where iOS would otherwise turn it into a sidebar.
        preferredPlacement="tabBar"
        disableTransparentOnScrollEdge
        // The same select tick FloatingTabs gives on a switch; a re-tap stays silent there too.
        screenListeners={({ route }) => ({
          focus: () => {
            focusedTab.current = route.name
          },
          tabPress: (e) => {
            if (!e.data.isPrevented && focusedTab.current !== route.name) haptics.select()
          },
        })}
      >
        {TABS.map((tab) => (
          <Trigger key={tab.name} name={tab.name} listeners={{ tabPress: () => onReselect(tab.name) }}>
            <Trigger.Label>{tab.label}</Trigger.Label>
            <Trigger.Icon sf={tab.sf} />
          </Trigger>
        ))}
      </NativeTabs>
      ) : (
        // Before iOS 26: the same five tabs in a floating capsule of our own, with the screens
        // running under it as they do under the system bar on iOS 26.
        <FloatingTabs
          tabs={TABS.map((tab) => ({
            name: tab.name,
            href: `/${tab.name}` as const,
            label: tab.label,
            icon: tab.icon,
            onReselect: () => onReselect(tab.name),
          }))}
        />
      )}
      </AuthedShell>
    </TransactionFeedProvider>
    </AccountMarksProvider>
  )
}
