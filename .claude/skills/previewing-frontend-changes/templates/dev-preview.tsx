// TEMPORARY screenshot page — copy to frontend/app/dev-preview.tsx, adapt, screenshot, then DELETE.
// Never commit it. It renders real app components with sample data, because the real screens need
// a signed-in account and the backend, which a cloud session doesn't have.
//
// One route, several views picked by query params (?view=…), so one server run covers every shot.
// Replace the example views with whatever the change touches; keep the helpers.
import { useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { categoryColors, colors, pageBackdrop, shadow } from '@/constants/theme'
import { CalendarCell } from '@/components/transactions/CalendarCell'
import { CalendarFilterSheet } from '@/components/transactions/CalendarFilterSheet'
import { aggregateMonth } from '@/lib/transactions/aggregateMonth'
import { monthDayActivity, type DayHeat, type DaySquare } from '@/lib/transactions/daySquares'
import { EMPTY_CALENDAR_FILTER } from '@/lib/transactions/calendarFilter'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import type { Category } from '@/types/domain'
// A Settings screen is a default export: import it and render it under a stand-in title bar.
import CalendarSettingsScreen from './(tabs)/settings/calendar-display'

// ---- Sample data helpers ------------------------------------------------------------------------

// `icon` must be a real slug from lib/categories/icons.ts, or chips and rows show a "?" icon.
const SAMPLE_CATEGORIES: { id: string; name: string; color: string; icon: string }[] = [
  { id: 'food', name: 'Food & Drink', color: categoryColors.foodAndDrink, icon: 'food-and-drink' },
  { id: 'transport', name: 'Transport', color: categoryColors.transport, icon: 'transport' },
  { id: 'shopping', name: 'Shopping', color: categoryColors.shopping, icon: 'shopping' },
  { id: 'bills', name: 'Bills', color: categoryColors.bills, icon: 'bills-and-utilities' },
  { id: 'fun', name: 'Entertainment', color: categoryColors.entertainment, icon: 'entertainment' },
  { id: 'home', name: 'Home', color: categoryColors.home, icon: 'home' },
  { id: 'income', name: 'Income', color: categoryColors.income, icon: 'income' },
]
const categoryById = new Map(SAMPLE_CATEGORIES.map((c) => [c.id, c as unknown as Category]))

let seq = 0
/**
 * One feed row with every FeedItem field filled, so it goes through the app's real logic
 * (aggregateMonth, applyCalendarFilter, …) like a real transaction. Feed convention: a positive
 * amount is money out, negative is money in.
 */
function feedRow(date: string, amount: number, categoryId: string | null, extra: Partial<FeedItem> = {}): FeedItem {
  return {
    id: `t${seq++}`, source: 'manual', amount, date, postedDate: date, merchantName: 'Sample merchant',
    categoryId, subcategoryId: null, categorySource: 'user', confidenceLevel: null, pfcDetailed: null,
    accountId: 'a1', pending: false, note: null, reimbursedAmount: null, netAmount: null,
    isReimbursementIncome: false, reimbursementCategoryId: null, reimbursementCategoryIds: [],
    transferId: null, transferKind: null, transferRole: null, transferSource: null,
    isBrokerageCashAccount: false, isSweptOutflow: false, hasCrossAccountCounterpart: false, links: [],
    ...extra,
  } as unknown as FeedItem
}

// A believable month: rent and a paycheck that dwarf the everyday days, as real data does.
const d = (day: number) => `2026-12-${String(day).padStart(2, '0')}`
const FEED: FeedItem[] = [
  feedRow(d(1), 1650, 'bills'), feedRow(d(1), 14, 'food'), feedRow(d(2), 38, 'food'), feedRow(d(2), 22, 'transport'),
  feedRow(d(3), 64, 'food'), feedRow(d(3), 120, 'shopping'), feedRow(d(4), 9, 'food'), feedRow(d(5), 72, 'fun'),
  feedRow(d(6), 210, 'home'), feedRow(d(8), 26, 'food'), feedRow(d(9), 140, 'bills'), feedRow(d(10), 55, 'food'),
  feedRow(d(11), 92, 'shopping'), feedRow(d(12), 160, 'fun'), feedRow(d(13), 12, 'food'),
  feedRow(d(15), -2400, 'income'), feedRow(d(15), 40, 'food'), feedRow(d(16), 340, 'shopping'),
  feedRow(d(17), 19, 'transport'), feedRow(d(18), 66, 'food'), feedRow(d(18), -85, 'income'),
  feedRow(d(19), 230, 'shopping'), feedRow(d(20), 35, 'food'),
]

// ---- Views --------------------------------------------------------------------------------------

export default function DevPreview() {
  const { view } = useLocalSearchParams<{ view?: string }>()
  if (view === 'settings') return <SettingsView />
  if (view === 'sheet') return <SheetView />
  return <CalendarView />
}

/** A settings screen as it sits in the Settings stack. */
function SettingsView() {
  return (
    <View style={{ flex: 1, backgroundColor: pageBackdrop.stops[0] }}>
      <Text className="py-3 text-center font-sansSemi text-base text-textPrimary">Calendar</Text>
      <CalendarSettingsScreen />
    </View>
  )
}

/** A bottom sheet: BottomSheet renders on web when `visible` starts true. */
function SheetView() {
  const [open, setOpen] = useState(true)
  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <CalendarFilterSheet
        visible={open}
        onClose={() => setOpen(false)}
        filter={EMPTY_CALENDAR_FILTER}
        onApply={() => {}}
        feed={FEED}
        categoryById={categoryById}
        subcategories={[]}
      />
    </View>
  )
}

const NO_SQUARES: DaySquare[] = []
const NO_HEAT: DayHeat = { tone: 'expense', intensity: 0 }

/** A screen's card rebuilt from its real parts, fed by the sample month through the real aggregation. */
function CalendarView() {
  const { spendByDay, spendByDayCategory } = useMemo(() => aggregateMonth(FEED), [])
  const activity = useMemo(
    () => monthDayActivity(spendByDay, spendByDayCategory, (id) => (id ? categoryById.get(id)?.color : undefined) ?? colors.textMuted),
    [spendByDay, spendByDayCategory],
  )
  const cells = [
    ...Array<null>(new Date(2026, 11, 1).getDay()).fill(null),
    ...Array.from({ length: 31 }, (_, i) => ({ day: i + 1, dateKey: d(i + 1) })),
  ]
  return (
    <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: 24 }}>
      <View className="mx-5 rounded-xl bg-surface p-3" style={shadow.sm}>
        <View className="flex-row flex-wrap">
          {cells.map((cell, i) =>
            cell ? (
              <View key={cell.dateKey} style={{ width: '14.28%' }}>
                <CalendarCell
                  day={cell.day}
                  dateKey={cell.dateKey}
                  netAmount={spendByDay.get(cell.dateKey)?.net ?? null}
                  hasReimbursement={false}
                  isToday={false}
                  isSelected={false}
                  onPress={() => {}}
                  squares={activity.get(cell.dateKey)?.squares ?? NO_SQUARES}
                  heat={activity.get(cell.dateKey)?.heat ?? NO_HEAT}
                  shadeMode="net"
                  isMasked={false}
                />
              </View>
            ) : (
              <View key={`empty-${i}`} style={{ width: '14.28%' }} />
            ),
          )}
        </View>
      </View>
    </View>
  )
}
