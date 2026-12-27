import { useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { router } from 'expo-router'
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/constants/links'
import { AuroraBackdrop } from '@/components/subscription/AuroraBackdrop'
import { PlanBadge } from '@/components/subscription/PlanBadge'
import { PlanChoice } from '@/components/subscription/PlanChoice'
import { TourLink } from '@/components/subscription/TourLink'
import { Button } from '@/components/ui/Button'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { usePlanPurchase } from '@/hooks/usePlanPurchase'
import { readNotificationPermission } from '@/lib/notifications/permission'
import { accountsBackBy, planDate, type Plan } from '@/lib/subscription/access'
import { perCycle, type PlanCycle } from '@/lib/subscription/purchases'
import { trialReminderDate } from '@/lib/subscription/trialReminder'

const DAY_MS = 24 * 60 * 60 * 1000
const ICON_SIZE = 40
/** Leaves room on a tall screen for the tour's link, or a message in its place, so the points never move. */
const POINTS_MAX_HEIGHT = 280

interface Point {
  icon: ComponentProps<typeof Ionicons>['name']
  title: string
  text: string
}

const BENEFITS: Point[] = [
  { icon: 'wallet', title: 'Every account together', text: 'Banks, cards and investments add up to one number.' },
  { icon: 'refresh', title: 'Always up to date', text: 'Balances and spending update on their own.' },
  { icon: 'checkmark-circle', title: 'Cancel any time', text: 'Change or stop your plan in your Apple account.' },
]

/** The points down the page. A trial's are joined by a line, since they happen in that order. */
function Points({ points, isTimeline }: { points: Point[]; isTimeline: boolean }) {
  return (
    <View style={{ flexGrow: 1, maxHeight: POINTS_MAX_HEIGHT }}>
      {points.map(({ icon, title, text }, i) => {
        const isLast = i === points.length - 1
        // The first step of a trial is happening now, the rest are still to come.
        const isFilled = isTimeline && i === 0
        return (
          <View key={title} className="flex-row gap-4" style={{ flexGrow: isLast ? 0 : 1 }}>
            <View className="items-center">
              <View
                className="items-center justify-center rounded-full"
                style={{ width: ICON_SIZE, height: ICON_SIZE, backgroundColor: isFilled ? colors.primary : colors.surface }}
              >
                <Ionicons name={icon} size={20} color={isFilled ? colors.textInverse : colors.primary} />
              </View>
              {isTimeline && !isLast ? (
                <View className="my-1 w-[3px] flex-1 rounded-full" style={{ backgroundColor: isFilled ? colors.primary : colors.surface }} />
              ) : null}
            </View>
            <View className={`flex-1 gap-0.5 ${isLast ? '' : 'pb-4'}`}>
              <Text className="font-sansSemi text-md text-textPrimary">{title}</Text>
              <Text className="font-sans text-base leading-5 text-textPrimary">{text}</Text>
            </View>
          </View>
        )
      })}
    </View>
  )
}

function FooterLink({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={12} accessibilityRole="button">
      <Text className="font-sansMed text-sm text-textPrimary">{label}</Text>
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

interface PaywallProps {
  /** Runs once a plan is running. */
  onActive?: () => void
  /** Offers a way on without a plan. */
  onNotNow?: () => void
  /** The plan this would replace, named in the headline. */
  endedPlan?: Plan | null
  /** Room to leave at the edges for the status bar, navigation bar and tab bar. */
  insets: { top: number; bottom: number }
  children?: ReactNode
}

/**
 * How the trial works, the plans, and one button, filling the screen. Everything about price comes from
 * Apple. App Review needs each plan's price and length, and the Terms and Privacy links, to stay on it.
 */
export function Paywall({ onActive, onNotNow, endedPlan, insets, children }: PaywallProps) {
  const [cycle, setCycle] = useState<PlanCycle>('monthly')
  const { isAvailable, offers, loadFailed, retry, busy, error, dismissError, buy, restore } = usePlanPurchase(onActive)
  const canRemind = useCanRemind()
  const offer = offers?.find((o) => o.cycle === cycle) ?? offers?.[0]

  const trialEnds = offer?.trialDays ? new Date(Date.now() + offer.trialDays * DAY_MS) : null
  const points: Point[] =
    trialEnds && offer
      ? [
          { icon: 'lock-open', title: 'Today', text: 'Connect up to 3 banks and 1 investment account for free.' },
          canRemind
            ? { icon: 'notifications', title: planDate(trialReminderDate(trialEnds)), text: 'We’ll remind you that your trial is ending. Cancel any time.' }
            : { icon: 'calendar', title: `Before ${planDate(trialEnds)}`, text: 'Cancel at least a day before and you won’t be charged.' },
          { icon: 'card', title: planDate(trialEnds), text: `Your plan starts at ${perCycle(offer)}, and you can connect more.` },
        ]
      : BENEFITS

  return (
    <View className="flex-1">
      <AuroraBackdrop />
      <View className="flex-1" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} contentContainerClassName="gap-5 px-5 pb-2 pt-4" alwaysBounceVertical={false}>
          <View className="items-center gap-4">
            {/* Not over a trial's timeline, which fills the screen with its three steps already. */}
            {trialEnds ? null : <PlanBadge kind={endedPlan?.period === 'trial' ? 'trial' : 'paid'} size={64} />}
            <View className="gap-1 self-stretch">
              <Text
                accessibilityRole="header"
                numberOfLines={1}
                adjustsFontSizeToFit
                className="text-center font-display text-xl text-textPrimary"
              >
                {trialEnds
                  ? 'How your free trial works'
                  : endedPlan
                    ? `Your ${endedPlan.period === 'trial' ? 'trial' : 'plan'} ended`
                    : 'Your money in one place'}
              </Text>
              {endedPlan?.connectionsRemovedAt ? (
                <Text className="text-center font-sansMed text-base text-textPrimary">{accountsBackBy(endedPlan.connectionsRemovedAt)}</Text>
              ) : null}
            </View>
          </View>
          <Points points={points} isTimeline={trialEnds !== null} />
          {children}
        </ScrollView>

        {/* Pinned with the button, so nobody can buy without seeing which plan is chosen. */}
        <View className="gap-3 px-5 pb-3 pt-2">
          {/* A message takes the tour's spot while it's up. Pinned, so a small screen doesn't hide it behind the plans. */}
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
              <Button label="Try Again" onPress={retry} />
            </>
          ) : !offers || !offer ? (
            <View className="py-8">
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : (
            <>
              <PlanChoice offers={offers} selected={offer.cycle} onSelect={setCycle} disabled={busy !== null} />
              <Button
                label={trialEnds ? 'Start Free Trial' : `Subscribe for ${perCycle(offer)}`}
                onPress={() => void buy(offer)}
                loading={busy === 'buying'}
                disabled={busy !== null}
              />
            </>
          )}
          {onNotNow ? (
            <Pressable onPress={onNotNow} disabled={busy !== null} hitSlop={8} accessibilityRole="button" className="items-center py-1">
              <Text className="font-sansSemi text-base text-textPrimary">Not Now</Text>
            </Pressable>
          ) : null}
          <View className="flex-row justify-between">
            {isAvailable ? (
              <FooterLink label={busy === 'restoring' ? 'Restoring…' : 'Restore Purchases'} onPress={restore} disabled={busy !== null} />
            ) : (
              <View />
            )}
            <View className="flex-row gap-5">
              <FooterLink label="Terms" onPress={() => Linking.openURL(TERMS_URL)} />
              <FooterLink label="Privacy" onPress={() => Linking.openURL(PRIVACY_POLICY_URL)} />
            </View>
          </View>
        </View>
      </View>
    </View>
  )
}
