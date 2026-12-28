import { useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { router } from 'expo-router'
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, glassPane, paywallType, spacing } from '@/constants/theme'
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/constants/links'
import { AuroraBackdrop } from '@/components/subscription/AuroraBackdrop'
import { GlassBadge } from '@/components/subscription/GlassBadge'
import { PlanChoice } from '@/components/subscription/PlanChoice'
import { TourLink } from '@/components/subscription/TourLink'
import { Button } from '@/components/ui/Button'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { GlassPane } from '@/components/ui/GlassPane'
import { usePlanPurchase } from '@/hooks/usePlanPurchase'
import { readNotificationPermission } from '@/lib/notifications/permission'
import { accountsBackBy, planDate, type Plan } from '@/lib/subscription/access'
import { perCycle, type PlanCycle } from '@/lib/subscription/purchases'
import { trialReminderDate } from '@/lib/subscription/trialReminder'
import { haptics } from '@/lib/ui/haptics'

const DAY_MS = 24 * 60 * 60 * 1000
const ICON_SIZE = 32
/**
 * Heights that decide what fits above the dock, so the points never slide under it. The dock's is fixed here rather
 * than measured: it grows once the prices load, and the badge would vanish as they did.
 */
const DOCK_HEIGHT = 312
const ROOM_FOR_BADGE = 384
const ROOM_FOR_WIDE_GAPS = 408

interface Point {
  icon: ComponentProps<typeof Ionicons>['name']
  title: string
  /** When it happens, for a trial's steps. */
  date?: string
}

const BENEFITS: Point[] = [
  { icon: 'wallet', title: 'Every account together' },
  { icon: 'refresh', title: 'Always up to date' },
  { icon: 'checkmark-circle', title: 'Cancel any time' },
]

/** The points down the page, one line each. A trial's are joined by a line, since they happen in that order. */
function Points({ points, isTimeline }: { points: Point[]; isTimeline: boolean }) {
  return (
    <GlassPane radius={glassPane.radius.pane} style={{ padding: spacing[4] }}>
      {points.map(({ icon, title, date }, i) => {
        // The first step of a trial is happening now, the rest are still to come.
        const isFilled = isTimeline && i === 0
        return (
          <View key={title}>
            {i > 0 ? (
              <View className="h-4 items-center" style={{ width: ICON_SIZE }}>
                {isTimeline ? <View className="w-0.5 flex-1" style={{ backgroundColor: colors.primary, opacity: 0.4 }} /> : null}
              </View>
            ) : null}
            <View className="flex-row items-center gap-4" accessible>
              <View
                className="items-center justify-center rounded-full"
                style={{ width: ICON_SIZE, height: ICON_SIZE, backgroundColor: isFilled ? colors.primary : glassPane.rim }}
              >
                <Ionicons name={icon} size={16} color={isFilled ? colors.textInverse : colors.primary} />
              </View>
              <Text className="flex-1 text-textPrimary" style={paywallType.title}>{title}</Text>
              {date ? <Text className="text-textPrimary" style={paywallType.title}>{date}</Text> : null}
            </View>
          </View>
        )
      })}
    </GlassPane>
  )
}

function FooterLink({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={12} accessibilityRole="button">
      <Text className="text-textPrimary" style={paywallType.caption}>{label}</Text>
    </Pressable>
  )
}

/** Whether a reminder could reach this phone; iOS only asks once, so a past "no" means it can't. */
function useCanRemind(): boolean {
  const [canRemind, setCanRemind] = useState(true)
  useEffect(() => {
    readNotificationPermission().then(
      ({ granted, canAskAgain }) => setCanRemind(granted || canAskAgain),
      () => setCanRemind(false),
    )
  }, [])
  return canRemind
}

const CLOSE_SIZE = 40

/** Out of the paywall, in the corner where iOS puts it. Asks once, plainly, since a stray tap would skip the offer. */
function CloseButton({ onClose, disabled }: { onClose: () => void; disabled: boolean }) {
  function confirmClose() {
    haptics.tap()
    Alert.alert('Continue without a plan?', 'You can start one any time in Settings.', [
      { text: 'Go Back', style: 'cancel' },
      { text: 'Continue', onPress: onClose },
    ])
  }
  return (
    <Pressable
      onPress={confirmClose}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Close"
      accessibilityState={{ disabled }}
      className="active:opacity-60"
    >
      <GlassPane layer="floating" radius={CLOSE_SIZE / 2} style={{ width: CLOSE_SIZE, height: CLOSE_SIZE }}>
        <View className="flex-1 items-center justify-center">
          <Ionicons name="close" size={24} color={colors.textPrimary} />
        </View>
      </GlassPane>
    </Pressable>
  )
}

interface PaywallProps {
  /** Runs once a plan is running. */
  onActive?: () => void
  /** Offers a way on without a plan: a close button, which asks first. */
  onClose?: () => void
  /** The plan this would replace, named in the headline. */
  endedPlan?: Plan | null
  /** Room to leave at the edges for the status bar, navigation bar and tab bar. */
  insets: { top: number; bottom: number }
  children?: ReactNode
}

/**
 * What a plan gives or how the trial works, on a pane of glass, scrolling under a floating glass dock with the
 * plans and one button. Everything about price comes from Apple. App Review needs each plan's price and length, and the Terms and Privacy links, to stay on it.
 */
export function Paywall({ onActive, onClose, endedPlan, insets, children }: PaywallProps) {
  const [cycle, setCycle] = useState<PlanCycle>('monthly')
  const { isAvailable, offers, loadFailed, retry, busy, error, dismissError, buy, restore } = usePlanPurchase(onActive)
  const canRemind = useCanRemind()
  const bottomGap = Math.max(insets.bottom, spacing[2])
  const room = useWindowDimensions().height - insets.top - bottomGap - DOCK_HEIGHT
  const [dockHeight, setDockHeight] = useState(0)
  const offer = offers?.find((o) => o.cycle === cycle) ?? offers?.[0]

  const trialEnds = offer?.trialDays ? new Date(Date.now() + offer.trialDays * DAY_MS) : null
  const points: Point[] =
    trialEnds
      ? [
          { icon: 'lock-open', title: 'Connect up to 3 banks', date: 'Today' },
          // Apple needs a cancellation at least a day ahead.
          canRemind
            ? { icon: 'notifications', title: 'We’ll remind you', date: planDate(trialReminderDate(trialEnds)) }
            : { icon: 'calendar', title: 'Cancel before', date: planDate(new Date(trialEnds.getTime() - DAY_MS)) },
          { icon: 'card', title: 'Your plan starts', date: planDate(trialEnds) },
        ]
      : BENEFITS

  const trialLength = offer?.trialDays ? `${offer.trialDays} ${offer.trialDays === 1 ? 'day' : 'days'}` : null

  return (
    <View className="flex-1">
      <AuroraBackdrop tone="glass" />
      <View className="flex-1" style={{ paddingTop: insets.top }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingBottom: dockHeight + spacing[2] }}
          contentContainerClassName={`justify-center px-4 ${room >= ROOM_FOR_WIDE_GAPS ? 'gap-6 pt-2' : 'gap-4'}`}
          scrollIndicatorInsets={{ bottom: dockHeight }}
          alwaysBounceVertical={false}
        >
          <View className="items-center gap-4">
            {room >= ROOM_FOR_BADGE ? <GlassBadge kind={trialEnds || endedPlan?.period === 'trial' ? 'trial' : 'paid'} /> : null}
            <View className="gap-2 self-stretch">
              <Text
                accessibilityRole="header"
                numberOfLines={2}
                adjustsFontSizeToFit
                className="text-center text-textPrimary"
                style={paywallType.display}
              >
                {trialLength
                  ? `Try ToFi\nfree for ${trialLength}`
                  : endedPlan
                    ? `Your ${endedPlan.period === 'trial' ? 'trial' : 'plan'} ended`
                    : 'Your money\nin one place'}
              </Text>
              {endedPlan?.connectionsRemovedAt ? (
                <Text className="text-center text-textPrimary" style={paywallType.title}>{accountsBackBy(endedPlan.connectionsRemovedAt)}</Text>
              ) : null}
            </View>
          </View>
          <Points points={points} isTimeline={trialEnds !== null} />
          {children}
        </ScrollView>
      </View>

      {/* Pinned with the button, so nobody can buy without seeing which plan is chosen. */}
      <View
        className="absolute inset-x-0 bottom-0 px-4"
        style={{ paddingBottom: bottomGap }}
        onLayout={(e) => setDockHeight(e.nativeEvent.layout.height)}
        pointerEvents="box-none"
      >
        <GlassPane layer="floating" radius={glassPane.radius.pane}>
          <View className="gap-4 p-4">
            {/* A message takes the tour's spot while it's up. Pinned, so a small screen doesn't hide it behind the plans. */}
            {error ? (
              <ErrorBanner message={error} onDismiss={dismissError} messageStyle={paywallType.title} />
            ) : (
              <TourLink onPress={() => router.push('/tour')} labelStyle={paywallType.title} />
            )}
            {!isAvailable ? (
              <Text className="py-4 text-center text-textPrimary" style={paywallType.title}>Update ToFi from the App Store to start a plan.</Text>
            ) : loadFailed && !offers ? (
              <>
                <Text className="text-center text-textPrimary" style={paywallType.title}>Couldn’t reach the App Store.</Text>
                <Button size="large" labelStyle={paywallType.title} label="Try Again" onPress={retry} />
              </>
            ) : !offers || !offer ? (
              <View className="py-8">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : (
              <>
                <PlanChoice offers={offers} selected={offer.cycle} onSelect={setCycle} disabled={busy !== null} />
                <Button
                  size="large"
                  labelStyle={paywallType.title}
                  label={trialEnds ? 'Start Free Trial' : `Subscribe for ${perCycle(offer)}`}
                  onPress={() => void buy(offer)}
                  loading={busy === 'buying'}
                  disabled={busy !== null}
                />
                {trialLength ? (
                  <Text className="-mt-2 text-center text-textPrimary" style={paywallType.caption}>
                    Free for {trialLength}, then {perCycle(offer)}. Cancel any time.
                  </Text>
                ) : null}
              </>
            )}
            <View className="flex-row justify-between">
              {isAvailable ? (
                <FooterLink label={busy === 'restoring' ? 'Restoring…' : 'Restore Purchases'} onPress={restore} disabled={busy !== null} />
              ) : (
                <View />
              )}
              <View className="flex-row gap-4">
                <FooterLink label="Terms" onPress={() => Linking.openURL(TERMS_URL)} />
                <FooterLink label="Privacy" onPress={() => Linking.openURL(PRIVACY_POLICY_URL)} />
              </View>
            </View>
          </View>
        </GlassPane>
      </View>

      {/* Last, so the page scrolls beneath it. */}
      {onClose ? (
        <View className="absolute right-4" style={{ top: insets.top + spacing[2] }}>
          <CloseButton onClose={onClose} disabled={busy !== null} />
        </View>
      ) : null}
    </View>
  )
}
