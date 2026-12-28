import type { ReactNode } from 'react'
import { Text, useWindowDimensions, View } from 'react-native'
import { usePageTint } from '@/components/widgets/PageTint'
import { colors, newTabsType } from '@/constants/theme'
import { CountUp } from '@/components/ui/CountUp'
import { FitText } from '@/components/ui/FitText'
import { MaskToggle } from '@/components/ui/MaskToggle'
import { ChangeLabel } from '@/components/networth/ChangeLabel'
import { formatGainPct } from '@/lib/accounts/holdings'
import { formatAmount, formatMaskableAmount } from '@/lib/format/money'

/** The page's sides, then the eye and the gap before it. */
const AROUND = 20 * 2 + 28

interface BalanceHeadlineProps {
  /** Names what the figure covers when it isn't the whole view, e.g. the one account filtered to. */
  label?: string
  value: number
  /** Balances are still loading: a placeholder bar stands in for the figure. */
  isLoading?: boolean
  /** The change over the chart's window, and as a share of where the window opened; none hides the line. */
  change: { amount: number; pct: number | null } | null
  /** Only what the screen doesn't already show, like "All time" where no chart names the window. */
  caption?: string
  isMasked: boolean
  /** Shown at the end of the change line: the ⓘ for how current the figures are. */
  info?: ReactNode
  /** Pinned to the right of the change line: the view's own control, like the trend/allocation switch. */
  accessory?: ReactNode
  /** How the figure runs to a new value on the redesigned page (CountUp). */
  seenKey?: string
  isInstant?: boolean
  isHidden?: boolean
}

/**
 * The top of each Net Worth view, under its tabs: the figure large with the eye beside it, then how
 * it moved over the chart's window in gain green or loss red. Hidden, only the percentage stays:
 * direction without magnitude.
 */
export function BalanceHeadline({ label, value, isLoading, change, caption, isMasked, info, accessory, seenKey, isInstant, isHidden }: BalanceHeadlineProps) {
  const isNew = usePageTint() != null
  const { width } = useWindowDimensions()
  return (
    <View className="gap-1.5 px-5">
      {label ? (
        <Text className="font-sansSemi text-sm text-textPrimary" numberOfLines={1}>
          {label}
        </Text>
      ) : null}
      <View className="flex-row">
        <MaskToggle color={colors.textSecondary}>
          {isLoading ? (
            <View className="h-10 w-44 rounded-md bg-surfaceRaised" />
          ) : isNew ? (
            <CountUp value={value} seenKey={seenKey} isInstant={isInstant} isHidden={isHidden}>
              {(shown) => (
                <FitText
                  text={formatMaskableAmount(shown, isMasked)}
                  widest={formatMaskableAmount(value, isMasked)}
                  type={newTabsType.balance}
                  room={width - AROUND}
                  className="shrink text-textPrimary"
                  style={{ fontVariant: ['tabular-nums'] }}
                />
              )}
            </CountUp>
          ) : (
            <Text
              className="shrink font-display text-2xl text-textPrimary"
              style={{ letterSpacing: -0.6, fontVariant: ['tabular-nums'] }}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatMaskableAmount(value, isMasked)}
            </Text>
          )}
        </MaskToggle>
      </View>
      {change || info || accessory ? (
        <View className="flex-row items-center gap-1.5">
          {change ? (
            <ChangeLabel
              change={change.amount}
              text={
                isMasked
                  ? formatGainPct(change.pct)
                  : `${formatAmount(Math.abs(change.amount))}${change.pct != null ? ` (${formatGainPct(change.pct)})` : ''}`
              }
            />
          ) : null}
          {caption ? <Text className="font-sans text-sm text-textSecondary">{caption}</Text> : null}
          {info}
          {accessory ? <View className="ml-auto">{accessory}</View> : null}
        </View>
      ) : null}
    </View>
  )
}
