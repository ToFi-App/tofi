import { useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { router } from 'expo-router'
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, shadow, spacing } from '@/constants/theme'
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/constants/links'
import { HeroBackground } from '@/components/home/HeroBackground'
import { PlanChoice } from '@/components/subscription/PlanChoice'
import { TourLink } from '@/components/subscription/TourLink'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { GlassButton } from '@/components/ui/GlassButton'
import { PageBackdrop } from '@/components/ui/PageBackdrop'
import { TintedIcon } from '@/components/ui/TintedIcon'
import { usePlanPurchase } from '@/hooks/usePlanPurchase'
import { readNotificationPermission } from '@/lib/notifications/permission'
import { accountsBackBy, planDate, type Plan } from '@/lib/subscription/access'
import { perCycle, type PlanCycle } from '@/lib/subscription/purchases'
import { trialReminderDate } from '@/lib/subscription/trialReminder'

const DAY_MS = 24 * 60 * 60 * 1000
const ICON_SIZE = 32
const APP_ICON_SIZE = 64
/** The white sheet riding up over the tinted top, as on Home. */
const SHEET_OVERLAP = 24
const SHEET_CORNERS = { borderTopLeftRadius: 28, borderTopRightRadius: 28 }
const SHEET_SHADOW = { shadowColor: '#000', shadowOffset: { width: 0, height: -6 }, shadowOpacity: 0.1, shadowRadius: 18 }
/**
 * Heights that decide whether the app icon fits above the sheet. The sheet's is fixed here rather than measured: it
 * grows once the prices load, and the icon would vanish as they did.
 */
const SHEET_HEIGHT = 480
const ROOM_FOR_ICON = 200
const ENDED_LINE_HEIGHT = 32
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

/** The points, one line each. A trial's are joined by a line, since they happen in that order. */
function Points({ points, isTimeline }: { points: Point[]; isTimeline: boolean }) {
  return (
    <Card style={{ padding: spacing[4] }}>
      {points.map(({ icon, title, date }, i) => (
        <View key={title}>
          {i > 0 ? (
            <View className="h-4 items-center" style={{ width: ICON_SIZE }}>
              {isTimeline ? <View className="w-0.5 flex-1 bg-primaryHairline" /> : null}
            </View>
          ) : null}
          <View className="flex-row items-center gap-3" accessible>
            <TintedIcon name={icon} color={colors.primary} size={ICON_SIZE} />
            <Text className="flex-1 font-sansMed text-base leading-[24px] text-textPrimary">{title}</Text>
            {date ? <Text className="font-sans text-base leading-[24px] text-textSecondary">{date}</Text> : null}
          </View>
        </View>
      ))}
    </Card>
  )
}

function FooterLink({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={12} accessibilityRole="button">
      <Text className="font-sansMed text-sm leading-[16px] text-textSecondary">{label}</Text>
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

/** Asks once, plainly, since a stray tap would skip the offer. */
function confirmClose(onClose: () => void) {
  Alert.alert('Continue without a plan?', 'You can start one any time in Settings.', [
    { text: 'Go Back', style: 'cancel' },
    { text: 'Continue', onPress: onClose },
  ])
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
 * Laid out as Home is: the offer on its tinted top, and a white sheet over it with what a plan gives or how the trial
 * works, the plans, and one button. Everything about price comes from Apple. App Review needs each plan's price and
 * length, and the Terms and Privacy links, to stay on it.
 */
export function Paywall({ onActive, onClose, endedPlan, insets, children }: PaywallProps) {
  const [cycle, setCycle] = useState<PlanCycle>('monthly')
  const { isAvailable, offers, loadFailed, retry, busy, error, dismissError, buy, restore } = usePlanPurchase(onActive)
  const canRemind = useCanRemind()
  const bottomGap = Math.max(insets.bottom, spacing[2])
  const room = useWindowDimensions().height - insets.top - bottomGap - SHEET_HEIGHT
  const hasIcon = room >= ROOM_FOR_ICON + (endedPlan?.connectionsRemovedAt ? ENDED_LINE_HEIGHT : 0)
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
    <View className="flex-1 bg-surface">
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} alwaysBounceVertical={false}>
        <View className="flex-1" style={{ paddingTop: insets.top, paddingBottom: SHEET_OVERLAP }}>
          <HeroBackground />
          <View className="flex-1 items-center justify-center gap-4 px-4 py-2">
            {hasIcon ? (
              <View style={[shadow.chip, { borderRadius: 16 }]}>
                <Image
                  source={require('../../assets/icon.png')}
                  accessible={false}
                  accessibilityIgnoresInvertColors
                  style={{ width: APP_ICON_SIZE, height: APP_ICON_SIZE, borderRadius: 16 }}
                />
              </View>
            ) : null}
            <View className="gap-2 self-stretch">
              <Text
                accessibilityRole="header"
                numberOfLines={2}
                adjustsFontSizeToFit
                className="text-center font-display text-2xl leading-[40px] text-textPrimary"
              >
                {trialLength
                  ? `Try ToFi\nfree for ${trialLength}`
                  : endedPlan
                    ? `Your ${endedPlan.period === 'trial' ? 'trial' : 'plan'} ended`
                    : 'Your money\nin one place'}
              </Text>
              {endedPlan?.connectionsRemovedAt ? (
                <Text className="text-center font-sansMed text-base leading-[24px] text-textPrimary">{accountsBackBy(endedPlan.connectionsRemovedAt)}</Text>
              ) : null}
            </View>
          </View>
        </View>

        <View style={[{ marginTop: -SHEET_OVERLAP, paddingBottom: bottomGap }, SHEET_SHADOW, SHEET_CORNERS]}>
          <PageBackdrop variant="sheet" rim cornerStyle={SHEET_CORNERS} />
          <View className="gap-4 p-4">
            <Points points={points} isTimeline={trialEnds !== null} />
            {/* A message takes the tour's spot while it's up, right above the plans it's about. */}
            {error ? (
              <ErrorBanner message={error} onDismiss={dismissError} />
            ) : (
              <TourLink onPress={() => router.push('/tour')} />
            )}
            {!isAvailable ? (
              <Text className="py-4 text-center font-sansMed text-base text-textPrimary">Update ToFi from the App Store to start a plan.</Text>
            ) : loadFailed && !offers ? (
              <>
                <Text className="text-center font-sansMed text-base text-textPrimary">Couldn’t reach the App Store.</Text>
                <Button size="large" label="Try Again" onPress={retry} />
              </>
            ) : !offers || !offer ? (
              <View className="justify-center" style={{ height: OFFER_HEIGHT }}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : (
              <>
                <PlanChoice offers={offers} selected={offer.cycle} onSelect={setCycle} disabled={busy !== null} />
                <Button
                  size="large"
                  label={trialEnds ? 'Start Free Trial' : `Subscribe for ${perCycle(offer)}`}
                  onPress={() => void buy(offer)}
                  loading={busy === 'buying'}
                  disabled={busy !== null}
                />
                {trialLength ? (
                  <Text className="-mt-2 text-center font-sans text-sm leading-[16px] text-textSecondary">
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
        </View>
      </ScrollView>

      {/* Last, so the page scrolls beneath it. */}
      {onClose ? (
        <View className="absolute right-4" style={{ top: insets.top + spacing[2] }}>
          <GlassButton onPress={() => confirmClose(onClose)} accessibilityLabel="Close" disabled={busy !== null}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </GlassButton>
        </View>
      ) : null}
    </View>
  )
}
