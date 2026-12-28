import { useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { router } from 'expo-router'
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, glassPane, paywallType, shadow, spacing } from '@/constants/theme'
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/constants/links'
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
const ICON_SIZE = 24
const APP_ICON_SIZE = 64
/**
 * Heights that decide whether the app icon fits above the card. The card's is fixed here rather than measured: it
 * grows once the prices load, and the icon would vanish as they did.
 */
const CARD_HEIGHT = 440
const ROOM_FOR_ICON = 208
/** The plans and the button, held open while the prices load. */
const OFFER_HEIGHT = 184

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

/** The points down the card, one line each. A trial's are joined by a line, since they happen in that order. */
function Points({ points, isTimeline }: { points: Point[]; isTimeline: boolean }) {
  return (
    <View>
      {points.map(({ icon, title, date }, i) => (
        <View key={title}>
          {i > 0 ? (
            <View className="h-4 items-center py-0.5" style={{ width: ICON_SIZE }}>
              {isTimeline ? <View className="w-px flex-1 bg-textMuted" /> : null}
            </View>
          ) : null}
          <View className="flex-row items-center gap-4" accessible>
            <View className="items-center justify-center" style={{ width: ICON_SIZE, height: ICON_SIZE }}>
              <Ionicons name={icon} size={20} color={colors.textPrimary} />
            </View>
            <Text className="flex-1 text-textPrimary" style={paywallType.title}>{title}</Text>
            {date ? <Text className="text-textSecondary" style={paywallType.title}>{date}</Text> : null}
          </View>
        </View>
      ))}
    </View>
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
      <GlassPane radius={CLOSE_SIZE / 2} style={{ width: CLOSE_SIZE, height: CLOSE_SIZE }}>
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
 * A photo with the app's icon and the offer on it, over one glass card: what a plan gives or how the trial works, the
 * plans, and one button. Everything about price comes from Apple. App Review needs each plan's price and length, and
 * the Terms and Privacy links, to stay on it.
 */
export function Paywall({ onActive, onClose, endedPlan, insets, children }: PaywallProps) {
  const [cycle, setCycle] = useState<PlanCycle>('monthly')
  const { isAvailable, offers, loadFailed, retry, busy, error, dismissError, buy, restore } = usePlanPurchase(onActive)
  const canRemind = useCanRemind()
  const bottomGap = Math.max(insets.bottom, spacing[2])
  const room = useWindowDimensions().height - insets.top - bottomGap - CARD_HEIGHT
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
    <View className="flex-1" style={{ backgroundColor: glassPane.photoBase }}>
      <Image
        source={require('../../assets/paywall/coast.jpg')}
        resizeMode="cover"
        accessible={false}
        accessibilityIgnoresInvertColors
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
      />
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top, paddingBottom: bottomGap }}
        contentContainerClassName="px-4"
        alwaysBounceVertical={false}
      >
        <View className="flex-1 items-center justify-center gap-4 pb-4 pt-2">
          {room >= ROOM_FOR_ICON ? (
            <View style={[shadow.md, { borderRadius: glassPane.radius.inset }]}>
              <Image
                source={require('../../assets/icon.png')}
                accessible={false}
                accessibilityIgnoresInvertColors
                style={{ width: APP_ICON_SIZE, height: APP_ICON_SIZE, borderRadius: glassPane.radius.inset }}
              />
            </View>
          ) : null}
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

        <GlassPane radius={glassPane.radius.pane}>
          <View className="gap-4 p-4">
            <Points points={points} isTimeline={trialEnds !== null} />
            {/* A message takes the tour's spot while it's up, right above the plans it's about. */}
            {error ? (
              <ErrorBanner message={error} onDismiss={dismissError} messageStyle={paywallType.title} />
            ) : (
              <TourLink onPress={() => router.push('/tour')} tone="ink" labelStyle={paywallType.title} />
            )}
            {!isAvailable ? (
              <Text className="py-4 text-center text-textPrimary" style={paywallType.title}>Update ToFi from the App Store to start a plan.</Text>
            ) : loadFailed && !offers ? (
              <>
                <Text className="text-center text-textPrimary" style={paywallType.title}>Couldn’t reach the App Store.</Text>
                <Button variant="ink" size="large" labelStyle={paywallType.title} label="Try Again" onPress={retry} />
              </>
            ) : !offers || !offer ? (
              <View className="justify-center" style={{ height: OFFER_HEIGHT }}>
                <ActivityIndicator color={colors.textPrimary} />
              </View>
            ) : (
              <>
                <PlanChoice offers={offers} selected={offer.cycle} onSelect={setCycle} disabled={busy !== null} />
                <Button
                  variant="ink"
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
            {children}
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
      </ScrollView>

      {/* Last, so the page scrolls beneath it. */}
      {onClose ? (
        <View className="absolute right-4" style={{ top: insets.top + spacing[2] }}>
          <CloseButton onClose={onClose} disabled={busy !== null} />
        </View>
      ) : null}
    </View>
  )
}
