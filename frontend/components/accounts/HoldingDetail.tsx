import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Text, View, useWindowDimensions } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, hexToRgba, spacing } from '@/constants/theme'
import { TrendChart, trendIsUp } from '@/components/visualizations/TrendChart'
import { RangeTabs } from '@/components/networth/RangeTabs'
import { INVESTMENT_RANGES } from '@/components/accounts/InvestmentHistoryChart'
import { useTrendViewport } from '@/hooks/useTrendViewport'
import { markerRadius } from '@/lib/charts/markers'
import { averageCost, changeColor, formatGainPct, formatShares, holdingGain, holdingGainPct, holdingLabel } from '@/lib/accounts/holdings'
import { SectionTitle } from '@/components/networth/ListCard'
import { ShowAllRow } from '@/components/ui/ShowAllRow'
import { bucketOf, formatTrendLabel, type Granularity, type TrendRange } from '@/lib/accounts/netWorthHistory'
import { dayOf, isoOf, rangeViewport, viewportBuckets, visiblePoints } from '@/lib/accounts/trendViewport'
import { holdingRangeChange } from '@/lib/investments/portfolio'
import { formatAmount, formatMaskableAmount } from '@/lib/format/money'
import { fillCalendarDays, holdingSymbol } from '@/lib/investments/accountHistory'
import { buildSecurityHistory, tradeMarkers, tradeTable, type TradeRow as Trade } from '@/lib/investments/securityHistory'
import { tradesNote, type TradesStatus } from '@/lib/investments/availability'
import type { DailyClose, Holding, InvestmentActivity, Split } from '@/types/domain'

const GRANULARITY: Granularity = 'day'
const DEFAULT_RANGE: TrendRange = '1W'
const CHART_H = 220
/** Trades shown; the newest are the ones a page like this is read for. */
const TRADE_LIMIT = 20

// The trades table's columns, main's proportions: what it was, when, then the two figures right-aligned
// so their digits line up down the column.
const COLUMNS = {
  kind: { flex: 0.8 },
  date: { flex: 1.6 },
  quantity: { flex: 0.9, textAlign: 'right' as const },
  price: { flex: 1.2, textAlign: 'right' as const },
}


interface HoldingDetailProps {
  holding: Holding
  inputs: { closes: Record<string, DailyClose[]>; splits: Split[]; activity: InvestmentActivity[] } | null
  earliest: string
  today: string
  isMasked: boolean
  /** Whether the trades behind the table came through. */
  trades: TradesStatus
  /** The position is read across more than one account. */
  isSeveral: boolean
  /** The position's share of what's in view — its account's holdings, or every account's; null when unknown. */
  portfolioShare?: number | null
  /** Shown at the end of the price-change line: the ⓘ for how current the figures are. */
  info?: ReactNode
  /** The window the chart opens on. */
  defaultRange?: TrendRange
  /** Reads one of the chart's trades, counted from the first in view, as tapping its dot would. */
  readTrade?: number | null
}

/**
 * One holding's page inside the account sheet: the stock's price over a window — the same zoomable
 * chart as the account, with buys and sells marked on it — then the position held in it, then its
 * trades as a table.
 *
 * The chart is the stock's price, not the position's value: a position's value jumps at every buy,
 * which isn't performance. How the user did is the position card's job — total return from cost
 * basis. Trade dots scale with the shares traded, and a selected dot reads "BUY 5 shares".
 * Prices are public, so the price figures ignore the hide toggle; everything about the position
 * honours it.
 */
export function HoldingDetail({ holding, inputs, earliest, today, isMasked, trades: tradesState, isSeveral, portfolioShare = null, info, defaultRange = DEFAULT_RANGE, readTrade }: HoldingDetailProps) {
  const { width: windowW } = useWindowDimensions()
  const symbol = holdingSymbol(holding)
  const activity = useMemo(
    () => (inputs?.activity ?? []).filter((r) => r.securityId === holding.securityId),
    [inputs, holding.securityId],
  )

  const series = useMemo(() => {
    if (!inputs || !symbol) return null
    return buildSecurityHistory({
      closes: inputs.closes[symbol] ?? [],
      splits: inputs.splits.filter((s) => s.symbol === symbol),
      activity,
      startDate: earliest,
      latestPrice: holding.institutionPrice,
      today,
    })
  }, [inputs, symbol, holding.institutionPrice, activity, earliest, today])

  const trendPoints = useMemo(
    // One point per calendar day, as the chart's scrub reads them (see fillCalendarDays).
    () => fillCalendarDays(series?.points ?? []).map((p) => ({ ...p, start: p.date, bucket: bucketOf(p.date, GRANULARITY) })),
    [series],
  )
  const { activeRange, chooseRange, viewport, handleZoomStart, handleZoomEnd, handleZoom, selectedIndex, handleSelect } =
    useTrendViewport({
      earliestDay: dayOf(earliest),
      todayDay: dayOf(today),
      yearStartDay: dayOf(`${today.slice(0, 4)}-01-01`),
      defaultRange,
    })
  // Each holding opens on the default window, not wherever the last one was left.
  useEffect(() => {
    chooseRange(defaultRange)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holding.securityId])

  const visible = useMemo(() => visiblePoints(trendPoints, GRANULARITY, viewport), [trendPoints, viewport])
  const slots = useMemo(() => viewportBuckets(viewport, GRANULARITY), [viewport])
  const linePoints = useMemo(() => visible.map((p) => ({ value: p.price })), [visible])
  const readIndex = selectedIndex != null && selectedIndex < visible.length ? selectedIndex : visible.length - 1
  const reading = visible[readIndex]
  const opening = visible[0]
  const priceChange = reading && opening ? reading.price - opening.price : 0
  const pricePct = opening && opening.price > 0 ? priceChange / opening.price : null
  const hasChange = reading != null && opening != null && visible.length >= 2
  // Dot area grows with the shares traded, against the biggest trade in view (see markerRadius).
  const markers = useMemo(() => {
    const dayMarkers = tradeMarkers(series?.trades ?? [], visible.map((p) => p.date))
    const largest = Math.max(0, ...dayMarkers.map((m) => m.quantity))
    return dayMarkers.map((m) => ({
      index: m.index,
      // Robinhood's trade colours, as in the table below: buys gain green, sells loss red.
      color: m.kind === 'buy' ? colors.gain : colors.loss,
      radius: markerRadius(m.quantity, largest),
      label: m.label,
    }))
  }, [series, visible])

  const readIndexOfTrade = readTrade == null ? readTrade : (markers[readTrade]?.index ?? null)
  useEffect(() => {
    if (readIndexOfTrade !== undefined) handleSelect(readIndexOfTrade)
  }, [readIndexOfTrade, handleSelect])

  // The position's change over the past week, read as the chart's 1W window and the Investments
  // view's rows read it: from that window's first day, with the trades since undone, so money put in
  // or taken out isn't counted as a gain (holdingRangeChange).
  const weekChange = useMemo(() => {
    if (!inputs) return null
    const todayDay = dayOf(today)
    const start = isoOf(rangeViewport('1W', todayDay, dayOf(earliest), todayDay).startDay)
    return holdingRangeChange({ holding, activity, closes: inputs.closes, splits: inputs.splits, start, today })
  }, [inputs, holding, activity, earliest, today])
  const totalGain = holdingGain(holding)
  const totalPct = holdingGainPct(holding)
  const avg = averageCost(holding)
  const allTrades = useMemo(() => tradeTable(activity), [activity])
  // The latest trades first, so a position traded often doesn't open on a page-long table; the rest
  // are already loaded and one tap away.
  const [showAllTrades, setShowAllTrades] = useState(false)
  const trades = showAllTrades ? allTrades : allTrades.slice(0, TRADE_LIMIT)
  const hiddenTrades = allTrades.length - trades.length
  // Only what's true of every position: a gap found somewhere in the account may not be in this one.
  const tradesGap = tradesState === 'incomplete' ? null : tradesNote(tradesState, isSeveral)

  return (
    <View>
      {/* Main's heading: the security's name, its price large, and how the price moved over the
          chart's window — only the colour is the branch's, gain green or loss red. */}
      <View className="items-start pb-2">
        <Text className="font-sansMed text-sm text-textSecondary" numberOfLines={1}>
          {holding.name ?? holdingLabel(holding)}
        </Text>
        <Text className="font-display text-2xl text-textPrimary">
          {formatAmount(reading?.price ?? holding.institutionPrice ?? 0)}
        </Text>
        {hasChange || info ? (
          <View className="mt-1 flex-row items-center gap-1.5">
            {hasChange ? (
              // Price changes are public, so the line ignores the hide toggle.
              <>
                {priceChange !== 0 ? (
                  <Ionicons name={priceChange > 0 ? 'caret-up' : 'caret-down'} size={14} color={changeColor(priceChange)} />
                ) : null}
                <Text className="font-sansSemi text-base" style={{ color: changeColor(priceChange) }}>
                  {formatAmount(Math.abs(priceChange))}
                  {pricePct != null ? ` (${formatGainPct(pricePct)})` : ''}
                </Text>
              </>
            ) : null}
            {info}
          </View>
        ) : null}
      </View>

      {series ? (
        // Edge to edge, like the account's chart: the negative margin cancels the page's padding.
        <View className="mb-6 mt-2" style={{ marginHorizontal: -spacing[5] }}>
          <View style={{ height: CHART_H }}>
            {visible.length > 0 ? (
              <TrendChart
                points={linePoints}
                slots={visible}
                granularity={GRANULARITY}
                slotStart={slots.first}
                slotCount={slots.count}
                baseline={opening?.price ?? 0}
                selectedIndex={selectedIndex}
                onSelect={handleSelect}
                onZoomStart={handleZoomStart}
                onZoomEnd={handleZoomEnd}
                onZoom={handleZoom}
                width={windowW}
                height={CHART_H}
                gradientId="holdingPriceArea"
                markers={markers}
              />
            ) : (
              <View className="flex-1 items-center justify-center">
                <Text className="font-sans text-sm text-textMuted">
                  No prices in this window
                </Text>
              </View>
            )}
          </View>
          <RangeTabs ranges={INVESTMENT_RANGES} value={activeRange} onChange={chooseRange} isUp={trendIsUp(linePoints, opening?.price ?? 0)} />
        </View>
      ) : (
        <Text className="py-4 font-sans text-xs leading-5 text-textMuted">
          No daily prices for this holding, so there&apos;s no chart. Its value comes from your brokerage.
        </Text>
      )}

      <SectionTitle title="Your position" />
      {/* Laid out as Robinhood does: what's held as a grid of four, each figure under its label, then
          the returns as full-width rows, label at the left and figure at the right. Labels dark and
          regular, figures semibold, so weight rather than a faded grey sets them apart. */}
      <View className="mt-2 flex-row flex-wrap">
        <Stat label="Shares" value={formatShares(holding.quantity)} />
        <Stat label="Market value" value={formatMaskableAmount(holding.institutionValue ?? 0, isMasked)} />
        <Stat label="Average cost" value={avg != null ? formatAmount(avg) : '—'} />
        <Stat label="Share of portfolio" value={portfolioShare != null ? formatShare(portfolioShare) : '—'} />
      </View>
      <View className="mt-2">
        <ReturnRow label="1-week return" gain={weekChange?.gain ?? null} pct={weekChange?.pct ?? null} isMasked={isMasked} />
        <ReturnRow label="Total return" gain={totalGain} pct={totalPct} isMasked={isMasked} />
      </View>

      {trades.length > 0 ? (
        <View className="mt-8 gap-3">
          <SectionTitle
            title="Activity"
            right={
              <Text className="font-sans text-sm text-textSecondary">
                {allTrades.length} {allTrades.length === 1 ? 'trade' : 'trades'}
              </Text>
            }
          />
          {/* Main's columns straight on the page, no card around them: dark headers over a hairline,
              each trade a row under the next, figures in even-width digits so they line up without a
              monospace face. */}
          <View>
            <View className="flex-row pb-2" style={{ borderBottomWidth: 1, borderColor: colors.primaryHairline }}>
              <Text className="font-sansSemi text-xs text-textPrimary" style={COLUMNS.kind}>Type</Text>
              <Text className="font-sansSemi text-xs text-textPrimary" style={COLUMNS.date}>Date</Text>
              <Text className="font-sansSemi text-xs text-textPrimary" style={COLUMNS.quantity}>Shares</Text>
              <Text className="font-sansSemi text-xs text-textPrimary" style={COLUMNS.price}>Price</Text>
            </View>
            {trades.map((trade, index) => (
              <TradeLine key={trade.id} trade={trade} isFirst={index === 0} />
            ))}
            {hiddenTrades > 0 ? <ShowAllRow label="Show all trades" onPress={() => setShowAllTrades(true)} /> : null}
          </View>
        </View>
      ) : null}
      {tradesGap ? <Text className="mt-4 font-sans text-xs leading-5 text-textPrimary">{tradesGap}</Text> : null}
    </View>
  )
}

/**
 * One trade as a row of the table: a small pill for which way the shares went, then the date, the
 * shares and the price each. Buys take gain green and sells loss red, as Robinhood colours trades and
 * as the chart's trade dots do. A share price discloses no balance, so it shows even with amounts
 * hidden.
 */
function TradeLine({ trade, isFirst }: { trade: Trade; isFirst: boolean }) {
  const isBuy = trade.kind === 'buy'
  const tone = isBuy ? colors.gain : colors.loss
  return (
    <View
      className="flex-row items-center py-3"
      style={isFirst ? undefined : { borderTopWidth: 1, borderColor: colors.primaryHairline }}
    >
      <View style={COLUMNS.kind}>
        <View className="self-start rounded-full px-2 py-0.5" style={{ backgroundColor: hexToRgba(tone, 0.12) }}>
          <Text className="font-sansSemi text-xs" style={{ color: tone }}>
            {isBuy ? 'Buy' : 'Sell'}
          </Text>
        </View>
      </View>
      <Text className="font-sans text-sm text-textPrimary" style={COLUMNS.date} numberOfLines={1}>
        {formatTrendLabel(trade.date, 'day', 'long')}
      </Text>
      <Text className="font-sans text-sm text-textPrimary" style={[COLUMNS.quantity, { fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
        {formatShares(trade.quantity)}
      </Text>
      <Text className="font-sansMed text-sm text-textPrimary" style={[COLUMNS.price, { fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
        {formatAmount(trade.price)}
      </Text>
    </View>
  )
}

/** A share of the whole as "18.42%", Robinhood's two places; a sliver reads "<0.01%". */
function formatShare(share: number): string {
  return share > 0 && share < 0.0001 ? '<0.01%' : `${(share * 100).toFixed(2)}%`
}

/**
 * One return as a full-width row: its label at the left, and at the right the amount in semibold with
 * the percentage after it in regular, both in gain green or loss red. The amount honours the hide
 * toggle; the percentage discloses no balance, so it doesn't.
 */
function ReturnRow({ label, gain, pct, isMasked }: { label: string; gain: number | null; pct: number | null; isMasked: boolean }) {
  const color = gain != null ? changeColor(gain) : colors.textPrimary
  return (
    <View className="flex-row items-baseline justify-between gap-3 py-2.5">
      <Text className="font-sans text-sm text-textPrimary">{label}</Text>
      {gain == null ? (
        <Text className="font-sansSemi text-base text-textPrimary">—</Text>
      ) : (
        <Text style={{ color, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
          <Text className="font-sansSemi text-base">{`${gain >= 0 ? '+' : '−'}${formatMaskableAmount(Math.abs(gain), isMasked)}`}</Text>
          {pct != null ? <Text className="font-sans text-base">{` (${formatGainPct(pct)})`}</Text> : null}
        </Text>
      )}
    </View>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View className="w-1/2 py-2 pr-3">
      <Text className="font-sans text-xs text-textPrimary">{label}</Text>
      <Text className="font-sansSemi text-base" style={{ color: color ?? colors.textPrimary, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
        {value}
      </Text>
    </View>
  )
}
