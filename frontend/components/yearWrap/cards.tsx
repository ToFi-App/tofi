import { useEffect, useState, type ReactNode } from 'react'
import { Pressable, Share, StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native'
import Animated, { Easing, ZoomIn, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg'
import { yearWrapColors as C, colors, hexToRgba } from '@/constants/theme'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import { GroupIcon } from '@/components/groups/GroupIcon'
import type { YearWrap } from '@/hooks/useYearWrap'
import {
  Body,
  CARD_PADDING,
  CardFrame,
  CountUp,
  GrowBar,
  Headline,
  Kicker,
  MONTHS_LONG,
  MONTHS_SHORT,
  Rise,
  Rule,
  Strong,
  dollars,
  percent,
  shortDate,
} from './primitives'

const TABULAR = { fontVariant: ['tabular-nums' as const] }

export interface CardSpec {
  key: string
  /** Text colour, and so whether the status bar and progress bars draw dark or light. */
  ink: string
  dark: boolean
  background: string | readonly string[]
  /** When, after the card appears, its big moment lands: a light buzz there. */
  hapticAt?: number
  confetti?: boolean
  /** Lets taps reach the card's own controls instead of moving the story on. */
  interactive?: boolean
  content: ReactNode
}

/**
 * The story's cards, in order, each only when there's something true to say: no comparison
 * without a full last year on record, no investment card without investments, no "favourite place"
 * from two visits.
 */
export function buildCards(wrap: YearWrap, masked: boolean, onRestart: () => void): CardSpec[] {
  const cards: CardSpec[] = [introCard(wrap)]
  if (wrap.spent > 0) cards.push(totalCard(wrap, masked))
  if (wrap.lastYear) cards.push(lastYearCard(wrap, masked))
  if (wrap.purchases > 0) cards.push(heatmapCard(wrap, masked))
  if (wrap.categories.length >= 2) cards.push(categoriesCard(wrap))
  if (wrap.favourite) cards.push(favouriteCard(wrap, masked))
  if (wrap.mostExpensive) cards.push(receiptCard(wrap, masked))
  if (wrap.trips.length > 0) cards.push(tripsCard(wrap, masked))
  const hasNetWorth = wrap.netWorth !== null && Math.abs(wrap.netWorth.change) >= 1
  if (hasNetWorth || wrap.investments.length > 0) cards.push(investmentsCard(wrap, masked, hasNetWorth))
  cards.push(personalityCard(wrap))
  cards.push(shareCard(wrap, masked, onRestart))
  return cards
}

function introCard(wrap: YearWrap): CardSpec {
  const c = C.intro
  return {
    key: 'intro',
    ink: c.ink,
    dark: false,
    background: c.stops,
    content: (
      <CardFrame label="ToFi · Year in review" note="Tap to start" ink={c.ink}>
        <Rise step={0}>
          <Text className="font-display" style={[TABULAR, { color: c.accent, fontSize: 116, lineHeight: 120, letterSpacing: -5 }]}>{wrap.year}</Text>
        </Rise>
        <Headline text={'That was a year.\nHere’s where the\nmoney went.'} color={c.ink} style={{ marginTop: 10 }} />
      </CardFrame>
    ),
  }
}

function totalCard(wrap: YearWrap, masked: boolean): CardSpec {
  const c = C.total
  const stats = [
    { value: wrap.purchases.toLocaleString('en-US'), label: 'purchases' },
    { value: dollars(wrap.perDay, masked), label: 'a day' },
    wrap.keptShare !== null ? { value: percent(wrap.keptShare), label: 'kept' } : { value: dollars(wrap.income, masked), label: 'came in' },
  ]
  return {
    key: 'total',
    ink: c.ink,
    dark: true,
    background: c.stops,
    hapticAt: 1850,
    content: (
      <CardFrame label="The big number" note="Not counting transfers, card payments or money paid back to you." ink={c.ink}>
        <Headline text="You spent" color={c.ink} size={28} />
        <Rise step={0.8}>
          <CountUp value={wrap.spent} format={(n) => dollars(n, masked)} color={c.ink} size={82} style={{ marginTop: 8 }} />
        </Rise>
        <Rise step={2.5}>
          <Rule color={c.ink} style={{ marginTop: 24, marginBottom: 18 }} />
          <View style={{ flexDirection: 'row' }}>
            {stats.map((s, i) => (
              <View key={s.label} style={{ flex: 1, paddingLeft: i ? 16 : 0, borderLeftWidth: i ? 1.5 : 0, borderColor: hexToRgba(c.ink, 0.18) }}>
                <Text className="font-display" numberOfLines={1} adjustsFontSizeToFit style={[TABULAR, { color: c.ink, fontSize: 26 }]}>{s.value}</Text>
                <Text className="font-sans" style={{ color: c.ink, opacity: 0.7, fontSize: 13, marginTop: 2 }}>{s.label}</Text>
              </View>
            ))}
          </View>
        </Rise>
      </CardFrame>
    ),
  }
}

function lastYearCard(wrap: YearWrap, masked: boolean): CardSpec {
  const c = C.lastYear
  const last = wrap.lastYear!
  const max = Math.max(last.spent, wrap.spent)
  const pct = Math.abs(Math.round(last.change * 100))
  const headline = pct === 0 ? 'About the same\nas last year.' : `You spent ${pct}% ${last.change < 0 ? 'less' : 'more'}\nthan last year.`
  return {
    key: 'last-year',
    ink: c.ink,
    dark: true,
    background: c.bg,
    content: (
      <CardFrame label={`Compared with ${wrap.year - 1}`} note={`January 1 to ${MONTHS_LONG[Number(wrap.through.slice(5, 7)) - 1]} ${Number(wrap.through.slice(8))}, both years.`} ink={c.ink}>
        <Headline text={headline} color={c.ink} />
        <Rise step={1.8} style={{ marginTop: 26, gap: 14 }}>
          {[
            { label: String(wrap.year - 1), amount: last.spent, color: c.before },
            { label: String(wrap.year), amount: wrap.spent, color: c.ink },
          ].map((row, i) => (
            <View key={row.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text className="font-display" style={{ color: c.ink, width: 44, fontSize: 15 }}>{row.label}</Text>
              <View style={{ flex: 1 }}>
                <GrowBar fraction={row.amount / max} color={row.color} track={hexToRgba(c.ink, 0.08)} height={16} delay={900 + i * 250} />
              </View>
              <Text className="font-display" style={[TABULAR, { color: c.ink, width: 78, textAlign: 'right', fontSize: 15 }]}>{dollars(row.amount, masked)}</Text>
            </View>
          ))}
        </Rise>
        {last.changes.length ? (
          <Rise step={2.8} style={{ marginTop: 26 }}>
            {last.changes.map((ch, i) => (
              <View key={ch.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderBottomWidth: i < last.changes.length - 1 ? 1 : 0, borderColor: hexToRgba(c.ink, 0.1) }}>
                <CategoryIcon icon={ch.icon} size={18} color={ch.color} />
                <Text className="font-display" style={{ color: c.ink, flex: 1, fontSize: 17 }}>{ch.name}</Text>
                <Text className="font-display" style={[TABULAR, { color: ch.change < 0 ? c.down : c.up, fontSize: 17 }]}>{percent(ch.change, true)}</Text>
              </View>
            ))}
          </Rise>
        ) : null}
      </CardFrame>
    ),
  }
}

function heatmapCard(wrap: YearWrap, masked: boolean): CardSpec {
  const c = C.heatmap
  return {
    key: 'heatmap',
    ink: c.ink,
    dark: true,
    background: c.bg,
    content: (
      <CardFrame label="Day by day" note="Darker squares are bigger spending days." ink={c.ink}>
        <Headline text={"Your year\nin spending"} color={c.ink} />
        <Heatmap wrap={wrap} />
        <Rise step={3.4} style={{ flexDirection: 'row', gap: 12, marginTop: 18 }}>
          <StatBox label="No-spend streak" value={wrap.streak ? `${wrap.streak.days} days` : '—'} note={wrap.streak ? `${shortDate(wrap.streak.start)}–${shortDate(wrap.streak.end)}` : 'Not this year'} keyColor={c.streak} ink={c.ink} />
          <StatBox label="Biggest day" value={wrap.biggestDay ? dollars(wrap.biggestDay.amount, masked) : '—'} note={wrap.biggestDay ? shortDate(wrap.biggestDay.date) : ''} keyColor={c.biggest} ink={c.ink} />
        </Rise>
      </CardFrame>
    ),
  }
}

function StatBox({ label, value, note, keyColor, ink }: { label: string; value: string; note: string; keyColor?: string; ink: string }) {
  return (
    <View style={{ flex: 1, borderRadius: 18, padding: 14, backgroundColor: colors.surface }}>
      <Text className="font-display" style={{ color: ink, opacity: 0.65, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' }}>{label}</Text>
      <Text className="font-display" numberOfLines={1} adjustsFontSizeToFit style={[TABULAR, { color: ink, fontSize: 24, marginTop: 4 }]}>{value}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
        {keyColor ? <View style={{ width: 9, height: 9, borderRadius: 2, borderWidth: 1.5, borderColor: keyColor }} /> : null}
        <Text className="font-sans" style={{ color: ink, opacity: 0.75, fontSize: 13 }}>{note}</Text>
      </View>
    </View>
  )
}

/**
 * Twelve little month calendars, a square a day, darker for a bigger day: the year's rhythm at a
 * glance, filling in month by month. Shades are by quantile of the user's own spending days, so a
 * quiet spender's map isn't all pale. The streak is outlined in amber and the biggest day in red.
 */
function Heatmap({ wrap }: { wrap: YearWrap }) {
  const c = C.heatmap
  const { width } = useWindowDimensions()
  const gap = 10
  const monthWidth = (width - CARD_PADDING * 2 - gap * 3) / 4
  const cell = (monthWidth - 2 * 6) / 7

  const amounts = wrap.days.filter((d) => d.hasData && d.amount > 0).map((d) => d.amount).sort((a, b) => a - b)
  const cut = (q: number) => amounts[Math.min(amounts.length - 1, Math.floor(q * amounts.length))] ?? 0
  const thresholds = [cut(0.25), cut(0.5), cut(0.8)]
  const level = (amount: number) => (amount <= 0 ? 0 : amount <= thresholds[0] ? 1 : amount <= thresholds[1] ? 2 : amount <= thresholds[2] ? 3 : 4)
  const inStreak = (date: string) => wrap.streak !== null && date >= wrap.streak.start && date <= wrap.streak.end

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: 12, marginTop: 22 }}>
      {MONTHS_SHORT.map((label, m) => {
        const days = wrap.days.filter((d) => Number(d.date.slice(5, 7)) === m + 1)
        const lead = (new Date(wrap.year, m, 1).getDay() + 6) % 7
        return (
          <Rise key={label} step={1 + m * 0.15} style={{ width: monthWidth }}>
            <Text className="font-display" style={{ color: c.ink, opacity: 0.55, fontSize: 10, letterSpacing: 1, marginBottom: 4 }}>{label.toUpperCase()}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>
              {Array.from({ length: lead }, (_, i) => <View key={`l${i}`} style={{ width: cell, height: cell }} />)}
              {days.map((d) => {
                const outline = wrap.biggestDay?.date === d.date ? c.biggest : inStreak(d.date) ? c.streak : null
                return (
                  <View
                    key={d.date}
                    style={{
                      width: cell,
                      height: cell,
                      borderRadius: 2,
                      backgroundColor: d.hasData ? c.scale[level(d.amount)] : c.noData,
                      borderWidth: outline ? 1.5 : 0,
                      borderColor: outline ?? 'transparent',
                    }}
                  />
                )
              })}
            </View>
          </Rise>
        )
      })}
    </View>
  )
}

function categoriesCard(wrap: YearWrap): CardSpec {
  const c = C.categories
  const [first, second] = wrap.categories
  const runaway = second ? first.share >= second.share * 1.6 : true
  return {
    key: 'categories',
    ink: c.ink,
    dark: false,
    background: c.stops,
    content: (
      <CardFrame label="Top categories" note="Share of everything you spent." ink={c.ink}>
        <Headline text={runaway ? `${first.name} won.\nIt wasn’t close.` : `${first.name}\ntook the top spot.`} color={c.ink} />
        <View style={{ marginTop: 28, gap: 16 }}>
          {wrap.categories.map((cat, i) => (
            <Rise key={cat.id} step={1.6 + i * 0.3}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 }}>
                <Text className="font-display" style={{ color: c.ink, fontSize: 17 }}>{cat.name}</Text>
                <Text className="font-display" style={[TABULAR, { color: c.ink, opacity: 0.7, fontSize: 17 }]}>{percent(cat.share)}</Text>
              </View>
              <GrowBar fraction={cat.share / first.share} color={cat.color} track={hexToRgba(c.ink, 0.12)} height={12} delay={900 + i * 150} />
            </Rise>
          ))}
        </View>
      </CardFrame>
    ),
  }
}

function favouriteCard(wrap: YearWrap, masked: boolean): CardSpec {
  const c = C.favourite
  const fav = wrap.favourite!
  return {
    key: 'favourite',
    ink: c.ink,
    dark: true,
    background: c.bg,
    hapticAt: 1700,
    content: (
      <CardFrame
        label="Your favourite place"
        note={fav.runnersUp.length ? `Runners-up: ${fav.runnersUp.map((r) => `${r.name} (${r.visits})`).join(', ')}` : undefined}
        ink={c.ink}
      >
        <Headline text={fav.name} color={c.ink} size={44} />
        <Rise step={1.2}>
          <CountUp value={fav.visits} format={(n) => String(Math.round(n))} color={c.accent} size={110} style={{ marginTop: 14 }} />
        </Rise>
        <Rise step={2.2}>
          <Body color={c.ink} style={{ fontSize: 20, opacity: 1, marginTop: 2 }}>
            visits · <Strong>{dollars(fav.amount, masked)}</Strong> in total
          </Body>
        </Rise>
        {fav.topWeekday ? (
          <Rise step={2.8}><Body color={c.ink} style={{ marginTop: 10 }}>Most often on a <Strong>{fav.topWeekday}</Strong>.</Body></Rise>
        ) : null}
      </CardFrame>
    ),
  }
}

function receiptCard(wrap: YearWrap, masked: boolean): CardSpec {
  const c = C.receipt
  return {
    key: 'receipt',
    ink: c.ink,
    dark: false,
    background: c.stops,
    hapticAt: 1700,
    content: (
      <CardFrame label="Your most expensive purchase" note="Rent and other bills aren’t counted." ink={c.ink}>
        <Receipt wrap={wrap} masked={masked} />
        {wrap.mostExpensive!.runnersUp.length ? (
          <Rise step={4.5} style={{ flexDirection: 'row', gap: 12 }}>
            {wrap.mostExpensive!.runnersUp.map((r, i) => (
              <View key={`${r.name}${r.date}`} style={{ flex: 1, backgroundColor: c.paper, padding: 12, transform: [{ rotate: i ? '2deg' : '-2.5deg' }] }}>
                <Text className="font-display" numberOfLines={1} style={{ color: c.paperInk, fontSize: 12, letterSpacing: 0.8 }}>{r.name.toUpperCase()}</Text>
                <Text className="font-mono" style={{ color: c.paperInk, opacity: 0.6, fontSize: 11, marginTop: 2 }}>{shortDate(r.date)}</Text>
                <Text className="font-display" style={[TABULAR, { color: c.paperInk, fontSize: 20, marginTop: 6 }]}>{masked ? dollars(0, true) : `$${r.amount.toFixed(2)}`}</Text>
              </View>
            ))}
          </Rise>
        ) : null}
      </CardFrame>
    ),
  }
}

/**
 * The biggest purchase as a paper receipt that prints out of a slot: store, date, category and
 * total, which is all a bank feed knows. Nothing on it is made up — no item names, no time of day.
 */
function Receipt({ wrap, masked }: { wrap: YearWrap; masked: boolean }) {
  const c = C.receipt
  const purchase = wrap.mostExpensive!
  const { width } = useWindowDimensions()
  const paperWidth = width - CARD_PADDING * 2 - 16
  const [height, setHeight] = useState(0)
  const offset = useSharedValue(-1)
  const printStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value * (height || 400) }] }))
  const [y, m, d] = purchase.date.split('-').map(Number)
  const weekday = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(y, m - 1, d).getDay()]
  const dateLine = `${weekday} ${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}/${y}`
  const dayOfYear = Math.round((new Date(y, m - 1, d).getTime() - new Date(y, 0, 1).getTime()) / 86_400_000) + 1
  const daysInYear = new Date(y, 1, 29).getMonth() === 1 ? 366 : 365
  const teeth = Math.floor(paperWidth / 12)
  const zigzag = Array.from({ length: teeth + 1 }, (_, i) => `${i * 12},0 ${i * 12 + 6},8`).join(' ') + ` ${paperWidth},0`
  const bars = Array.from({ length: 54 }, (_, i) => ((i * 7919) % 5) + 1)

  return (
    <View>
      <View style={{ height: 10, marginHorizontal: -6, borderRadius: 6, backgroundColor: c.slot, zIndex: 2 }} />
      <View style={{ overflow: 'hidden', marginTop: -5, paddingHorizontal: 8, paddingBottom: 16 }}>
        <Animated.View
          onLayout={(e) => {
            if (height) return
            setHeight(e.nativeEvent.layout.height)
            offset.value = withDelay(350, withTiming(0, { duration: 1500, easing: Easing.bezier(0.3, 0.7, 0.3, 1) }))
          }}
          style={printStyle}
        >
          <View style={{ backgroundColor: c.paper, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 14 }}>
            <Text className="font-display" numberOfLines={1} adjustsFontSizeToFit style={{ color: c.paperInk, fontSize: 26, letterSpacing: 2, textAlign: 'center' }}>{purchase.name.toUpperCase()}</Text>
            <ReceiptLine left={dateLine} right={`DAY ${dayOfYear}/${daysInYear}`} style={{ marginTop: 12 }} />
            <Dashes />
            <ReceiptLine left={purchase.categoryName ?? 'Purchase'} right={masked ? '****' : purchase.amount.toFixed(2)} />
            <Dashes />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 }}>
              <Text className="font-mono" style={{ color: c.paperInk, fontSize: 15 }}>TOTAL</Text>
              <CountUp value={purchase.amount} format={(n) => (masked ? dollars(0, true) : `$${n.toFixed(2)}`)} color={c.paperInk} size={34} delay={1500} duration={900} style={{ letterSpacing: -1 }} />
            </View>
            <Dashes />
            <Text className="font-mono" style={{ color: c.paperInk, opacity: 0.75, fontSize: 11, textAlign: 'center', marginTop: 4 }}>
              {purchase.isBiggestDay ? `★ Your biggest day of ${wrap.year} ★` : `★ Your biggest purchase of ${wrap.year} ★`}
            </Text>
            <Svg width="100%" height={32} style={{ marginTop: 12 }}>
              {bars.map((w, i) => <Rect key={i} x={`${(i / bars.length) * 100}%`} y={0} width={w * 0.8} height={32} fill={c.paperInk} opacity={0.85} />)}
            </Svg>
          </View>
          <Svg width={paperWidth} height={8}>
            <Polygon points={zigzag} fill={c.paper} />
          </Svg>
        </Animated.View>
      </View>
    </View>
  )
}

function ReceiptLine({ left, right, style }: { left: string; right: string; style?: object }) {
  return (
    <View style={[{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }, style]}>
      <Text className="font-mono" style={{ color: C.receipt.paperInk, fontSize: 13 }}>{left}</Text>
      <Text className="font-mono" style={{ color: C.receipt.paperInk, fontSize: 13 }}>{right}</Text>
    </View>
  )
}

function Dashes() {
  return <View style={{ borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: hexToRgba(C.receipt.paperInk, 0.35), marginTop: 12, marginBottom: 4 }} />
}

function tripsCard(wrap: YearWrap, masked: boolean): CardSpec {
  const c = C.trips
  const shown = wrap.trips.slice(0, 3)
  const top = shown[0]
  const n = wrap.trips.length
  return {
    key: 'trips',
    ink: c.ink,
    dark: true,
    background: c.bg,
    hapticAt: 1700,
    content: (
      <CardFrame
        label="Trips & groups"
        note={n > 1 ? `${top.group.name} was the priciest, at about ${dollars(top.spent / Math.max(1, top.transactions), masked)} a transaction.` : undefined}
        ink={c.ink}
      >
        <Headline text={n === 1 ? `${top.group.name} cost you` : `${n} trips cost you`} color={c.ink} />
        <Rise step={0.8}>
          <CountUp value={wrap.tripsSpent} format={(v) => dollars(v, masked)} color={c.ink} size={72} style={{ marginTop: 10, marginBottom: 18 }} />
        </Rise>
        <View style={{ gap: 10 }}>
          {shown.map((trip, i) => (
            <Rise key={trip.group.id} step={2 + i * 0.35}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.card, borderRadius: 18, padding: 12 }}>
                <GroupIcon color={trip.group.color} icon={trip.group.icon} size={40} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text className="font-display" numberOfLines={1} style={{ color: c.ink, fontSize: 16 }}>{trip.group.name}</Text>
                  <Text className="font-sans" style={{ color: c.ink, opacity: 0.7, fontSize: 13 }}>
                    {`${MONTHS_LONG[trip.month]} · ${trip.transactions} ${trip.transactions === 1 ? 'transaction' : 'transactions'}`}
                  </Text>
                  <View style={{ marginTop: 8 }}>
                    <GrowBar fraction={trip.spent / top.spent} color={trip.group.color ?? c.bars[i]} track={hexToRgba(c.ink, 0.08)} height={6} delay={1300 + i * 200} />
                  </View>
                </View>
                <Text className="font-display" style={[TABULAR, { color: c.ink, fontSize: 18, width: 76, textAlign: 'right', alignSelf: 'flex-start', marginTop: 2 }]}>
                  {dollars(trip.spent, masked)}
                </Text>
              </View>
            </Rise>
          ))}
        </View>
      </CardFrame>
    ),
  }
}

/**
 * Net worth and investments together, as one card: how much the user's net worth moved this year,
 * with its line, then how what they hold did. Either half shows alone when only it has data.
 */
function investmentsCard(wrap: YearWrap, masked: boolean, hasNetWorth: boolean): CardSpec {
  const c = C.investments
  const nw = wrap.netWorth
  const holdings = wrap.investments.slice(0, 3)
  const up = (nw?.change ?? 0) >= 0
  return {
    key: 'investments',
    ink: c.ink,
    dark: false,
    background: c.stops,
    hapticAt: hasNetWorth ? 1700 : undefined,
    content: (
      <CardFrame label={hasNetWorth ? 'Net worth & investments' : 'Your investments'} note={holdings.length ? 'Your return since January on what you hold now, counting when you bought.' : undefined} ink={c.ink}>
        {hasNetWorth && nw ? (
          <>
            <Headline text={`Your net worth\n${up ? 'grew' : 'fell'} by`} color={c.ink} />
            <Rise step={0.8}>
              <CountUp value={Math.abs(nw.change)} format={(v) => dollars(v, masked, up ? '+' : '−')} color={c.accent} size={80} style={{ marginTop: 10 }} />
            </Rise>
            {nw.share !== null ? (
              <Rise step={1.8}><Body color={c.ink}>That’s <Strong>{percent(nw.share, true)}</Strong> since January.</Body></Rise>
            ) : null}
            <Rise step={2.2}><Sparkline series={nw.series} color={c.accent} dot={c.ink} /></Rise>
          </>
        ) : (
          <Headline text={'How your\ninvestments did'} color={c.ink} />
        )}
        {holdings.length ? (
          <Rise step={hasNetWorth ? 3 : 1.2}>
            {hasNetWorth ? <Rule color={c.ink} style={{ marginTop: 22, marginBottom: 4 }} /> : <View style={{ height: 20 }} />}
            {holdings.map((inv, i) => (
              <View key={inv.symbol} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: 11, borderBottomWidth: i < holdings.length - 1 ? 1 : 0, borderColor: hexToRgba(c.ink, 0.14) }}>
                <Text className="font-display" style={{ color: c.ink, fontSize: 17 }}>
                  {inv.symbol}
                  {i === 0 ? <Text className="font-sansMed" style={{ fontSize: 13, opacity: 0.7 }}>{'  ·  best performer'}</Text> : null}
                </Text>
                <Text className="font-display" style={[TABULAR, { color: inv.change >= 0 ? c.up : c.down, fontSize: 17 }]}>{percent(inv.change, true)}</Text>
              </View>
            ))}
          </Rise>
        ) : null}
      </CardFrame>
    ),
  }
}

function Sparkline({ series, color, dot }: { series: number[]; color: string; dot: string }) {
  const { width } = useWindowDimensions()
  const w = width - CARD_PADDING * 2
  const h = 80
  const min = Math.min(...series)
  const max = Math.max(...series)
  const span = max - min || 1
  const pts = series.map((v, i) => [(i / Math.max(1, series.length - 1)) * (w - 8) + 4, h - 7 - ((v - min) / span) * (h - 14)])
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const [lx, ly] = pts[pts.length - 1]
  return (
    <Svg width={w} height={h} style={{ marginTop: 16 }}>
      <Path d={d} stroke={color} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx={lx} cy={ly} r={5} fill={dot} />
    </Svg>
  )
}

function personalityCard(wrap: YearWrap): CardSpec {
  const c = C.personality
  const p = wrap.personality
  return {
    key: 'personality',
    ink: c.ink,
    dark: false,
    background: c.stops,
    hapticAt: 900,
    confetti: true,
    content: (
      <CardFrame label="Your money personality" ink={c.ink} center>
        <View style={{ alignItems: 'center' }}>
          <Animated.View
            entering={ZoomIn.delay(150).springify().damping(9)}
            style={{ width: 168, height: 168, borderRadius: 84, alignItems: 'center', justifyContent: 'center', backgroundColor: hexToRgba(c.ink, 0.18), borderWidth: 3, borderColor: hexToRgba(c.ink, 0.4) }}
          >
            <Text style={{ fontSize: 80 }}>{p.emoji}</Text>
          </Animated.View>
          <Headline text={p.title} color={c.ink} size={42} center style={{ marginTop: 22 }} />
          <Rise step={2.6}><Body color={c.ink} style={{ marginTop: 12, textAlign: 'center' }}>{p.blurb}</Body></Rise>
          <Rise step={3.2} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 20 }}>
            {p.traits.map((trait) => (
              <View key={trait} style={{ backgroundColor: hexToRgba(c.ink, 0.2), borderRadius: 99, paddingHorizontal: 12, paddingVertical: 7 }}>
                <Text className="font-display" style={{ color: c.ink, fontSize: 13 }}>{trait}</Text>
              </View>
            ))}
          </Rise>
        </View>
      </CardFrame>
    ),
  }
}

function shareCard(wrap: YearWrap, masked: boolean, onRestart: () => void): CardSpec {
  const c = C.share
  return {
    key: 'share',
    ink: c.ink,
    dark: true,
    background: c.bg,
    interactive: true,
    content: <ShareContent wrap={wrap} masked={masked} onRestart={onRestart} />,
  }
}

/**
 * The card to show friends. Amounts are hidden by default — a top category and a favourite café
 * are fun to post, a salary isn't — and the share sheet sends the same card as text. A sheen
 * crosses it once as it appears, like a card being dealt.
 */
function ShareContent({ wrap, masked, onRestart }: { wrap: YearWrap; masked: boolean; onRestart: () => void }) {
  const c = C.share
  const p = C.personality
  const { width } = useWindowDimensions()
  const cardWidth = Math.min(340, width - CARD_PADDING * 2 - 24)
  const [hideAmounts, setHideAmounts] = useState(true)
  const hidden = hideAmounts || masked
  const rows: [string, string][] = []
  if (wrap.topCategory) rows.push(['Top category', `${wrap.topCategory.name} · ${percent(wrap.topCategory.share)}`])
  if (wrap.favourite) rows.push(['Favourite', `${wrap.favourite.name} · ${wrap.favourite.visits}×`])
  if (wrap.investments[0]) rows.push(['Best investment', `${wrap.investments[0].symbol} · ${percent(wrap.investments[0].change, true)}`])
  else if (wrap.trips.length) rows.push(['Trips', String(wrap.trips.length)])
  rows.push(['Spent', hidden ? '•••••' : dollars(wrap.spent, false)])

  const share = () => {
    const lines = [`My ${wrap.year} in ToFi: ${wrap.personality.title} ${wrap.personality.emoji}`, ...rows.filter(([k]) => !(hidden && k === 'Spent')).map(([k, v]) => `${k}: ${v}`)]
    void Share.share({ message: lines.join('\n') })
  }

  return (
    <View style={{ flex: 1 }}>
      <Kicker color={c.ink} style={{ textAlign: 'center' }}>Share your year</Kicker>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Rise step={0.4}>
          <LinearGradient colors={p.stops as unknown as [string, string]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={{ width: cardWidth, height: cardWidth * 1.4, borderRadius: 26, padding: 22, overflow: 'hidden' }}>
            <Text className="font-display" style={{ color: p.ink, opacity: 0.85, fontSize: 14, letterSpacing: 1.5 }}>{`MY ${wrap.year} IN TOFI`}</Text>
            <Text style={{ fontSize: 52, marginTop: 12 }}>{wrap.personality.emoji}</Text>
            <Text className="font-display" style={{ color: p.ink, fontSize: 30, lineHeight: 32, letterSpacing: -0.8, marginTop: 8 }}>{wrap.personality.title}</Text>
            <View style={{ flex: 1 }} />
            {rows.map(([k, v]) => (
              <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, borderTopWidth: 1, borderColor: hexToRgba(p.ink, 0.3), paddingTop: 10, marginTop: 10 }}>
                <Text className="font-sansSemi" style={{ color: p.ink, fontSize: 14 }}>{k}</Text>
                <Text className="font-display" numberOfLines={1} style={[TABULAR, { color: p.ink, fontSize: 14, flexShrink: 1, textAlign: 'right' }]}>{v}</Text>
              </View>
            ))}
            <Text className="font-display" style={{ color: p.ink, opacity: 0.8, fontSize: 13, marginTop: 14 }}>tofi</Text>
            <Sheen width={cardWidth} height={cardWidth * 1.4} />
          </LinearGradient>
        </Rise>
      </View>
      <Rise step={1.2}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Switch value={hideAmounts} onValueChange={setHideAmounts} disabled={masked} />
          <Text className="font-sans" style={{ color: c.ink, opacity: 0.8, fontSize: 13 }}>Hide amounts</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <Pressable onPress={share} accessibilityRole="button" style={{ flex: 1, backgroundColor: colors.primary, borderRadius: 16, paddingVertical: 15, alignItems: 'center' }}>
            <Text className="font-display" style={{ color: colors.textInverse, fontSize: 15 }}>Share</Text>
          </Pressable>
          <Pressable onPress={onRestart} accessibilityRole="button" style={{ flex: 1, backgroundColor: c.button, borderRadius: 16, paddingVertical: 15, alignItems: 'center' }}>
            <Text className="font-display" style={{ color: c.ink, fontSize: 15 }}>Watch again</Text>
          </Pressable>
        </View>
      </Rise>
    </View>
  )
}

/** One diagonal band of light that crosses the share card once. */
function Sheen({ width, height }: { width: number; height: number }) {
  const x = useSharedValue(-width * 0.7)
  useEffect(() => {
    x.value = withDelay(1100, withTiming(width * 1.3, { duration: 1500, easing: Easing.inOut(Easing.cubic) }))
  }, [width, x])
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { rotate: '14deg' }] }))
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -height * 0.3, left: 0, width: width * 0.4, height: height * 1.6 }, style]}>
      <LinearGradient
        colors={[hexToRgba(C.personality.ink, 0), hexToRgba(C.personality.ink, 0.35), hexToRgba(C.personality.ink, 0)]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  )
}
