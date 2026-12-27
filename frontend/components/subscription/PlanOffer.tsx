import { useState } from 'react'
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/constants/links'
import { PlanChoice } from '@/components/subscription/PlanChoice'
import { Button } from '@/components/ui/Button'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { usePlanPurchase } from '@/hooks/usePlanPurchase'
import { planDate, trialLength } from '@/lib/subscription/access'
import { perCycle, type PlanCycle } from '@/lib/subscription/purchases'

const DAY_MS = 24 * 60 * 60 * 1000

/** One point on the trial's timeline, joined to the next by a line. */
function TimelineStep({ when, what, isLast = false }: { when: string; what: string; isLast?: boolean }) {
  return (
    <View className="flex-row gap-3">
      <View className="items-center">
        <View className="mt-1.5 h-3 w-3 rounded-full" style={{ backgroundColor: colors.primary }} />
        {isLast ? null : <View className="w-0.5 flex-1" style={{ backgroundColor: colors.borderStrong }} />}
      </View>
      <View className={`flex-1 gap-0.5 ${isLast ? '' : 'pb-5'}`}>
        <Text className="font-sansSemi text-base text-textPrimary">{when}</Text>
        <Text className="font-sans text-base leading-6 text-textPrimary">{what}</Text>
      </View>
    </View>
  )
}

function LegalLink({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={10} accessibilityRole="button">
      <Text className="font-sansMed text-sm text-primary">{label}</Text>
    </Pressable>
  )
}

/**
 * What a plan gives and what it costs, with the button that starts one. Everything about the price
 * comes from Apple, and the renewal terms sit under the button because App Review requires it there.
 */
export function PlanOffer({ onActive }: { onActive?: () => void }) {
  // Monthly until they pick otherwise, so nobody is charged for a year by tapping through.
  const [cycle, setCycle] = useState<PlanCycle>('monthly')
  const { isAvailable, offers, loadFailed, retry, busy, error, dismissError, buy, restore } = usePlanPurchase(onActive)
  const offer = offers?.find((o) => o.cycle === cycle) ?? offers?.[0]
  const trial = offer?.trialDays ? { length: trialLength(offer.trialDays), ends: planDate(new Date(Date.now() + offer.trialDays * DAY_MS)) } : null

  const title = trial ? `Try it free for ${trial.length}` : 'Connect your banks'
  const heading = (
    <View className="gap-2">
      <Text className="font-sansSemi text-xl text-textPrimary">{title}</Text>
      <Text className="font-sans text-base leading-6 text-textPrimary">
        Connected accounts keep your balances, spending and investments up to date on their own.
      </Text>
    </View>
  )

  if (!isAvailable) {
    return (
      <View className="gap-6">
        {heading}
        <Text className="font-sans text-base leading-6 text-textPrimary">Update ToFi from the App Store to start a plan.</Text>
      </View>
    )
  }

  if (!offers || !offer) {
    return (
      <View className="gap-6">
        {heading}
        {loadFailed ? (
          <View className="gap-4">
            <Text className="font-sans text-base leading-6 text-textPrimary">Couldn’t reach the App Store.</Text>
            <Button label="Try Again" variant="secondary" onPress={retry} />
          </View>
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
      </View>
    )
  }

  return (
    <View className="gap-6">
      {heading}

      {trial ? (
        <View>
          <TimelineStep when="Today" what="Connect up to 3 banks and 1 investment account. You pay nothing." />
          <TimelineStep when={`Before ${trial.ends}`} what="Cancel any time and you won’t be charged." />
          <TimelineStep when={trial.ends} what={`Your plan starts at ${perCycle(offer)}, and you can connect more.`} isLast />
        </View>
      ) : (
        <View className="gap-3">
          {['Banks, credit cards and investments', 'Updates on their own, every day', 'Cancel any time'].map((line) => (
            <View key={line} className="flex-row items-center gap-3">
              <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
              <Text className="flex-1 font-sans text-base text-textPrimary">{line}</Text>
            </View>
          ))}
        </View>
      )}

      {offers.length > 1 ? (
        <PlanChoice offers={offers} selected={offer.cycle} onSelect={setCycle} disabled={busy !== null} />
      ) : null}

      {error ? <ErrorBanner message={error} onDismiss={dismissError} /> : null}

      <View className="gap-3">
        <Button
          label={trial ? 'Start Free Trial' : `Subscribe for ${offer.price} a ${offer.cycle === 'annual' ? 'Year' : 'Month'}`}
          onPress={() => void buy(offer)}
          loading={busy === 'buying'}
          disabled={busy !== null}
        />
        <Text className="text-center font-sans text-sm leading-5 text-textPrimary">
          {trial ? `Free until ${trial.ends}, then ${perCycle(offer)}.` : `${perCycle(offer)}.`} Renews every{' '}
          {offer.cycle === 'annual' ? 'year' : 'month'} until you
          cancel in your Apple account settings, at least a day before it renews.
        </Text>
      </View>

      <View className="flex-row flex-wrap justify-center gap-x-6 gap-y-2">
        <LegalLink label={busy === 'restoring' ? 'Restoring…' : 'Restore Purchases'} onPress={restore} disabled={busy !== null} />
        <LegalLink label="Terms" onPress={() => Linking.openURL(TERMS_URL)} />
        <LegalLink label="Privacy" onPress={() => Linking.openURL(PRIVACY_POLICY_URL)} />
      </View>
    </View>
  )
}
