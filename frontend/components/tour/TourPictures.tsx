import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { categoryColors, colors, hexToRgba, shadow } from '@/constants/theme'
import { TileIcon } from '@/components/ui/TileIcon'

// Small pictures of the app for the tour, all made-up: nobody has signed in when these show.

function Card({ children }: { children: ReactNode }) {
  return (
    <View className="w-full gap-4 rounded-xl bg-surface p-5" style={shadow.lift}>
      {children}
    </View>
  )
}

function Row({ icon, color, name, amount }: { icon: React.ComponentProps<typeof Ionicons>['name']; color: string; name: string; amount: string }) {
  return (
    <View className="flex-row items-center gap-3">
      <TileIcon name={icon} color={color} />
      <Text className="flex-1 font-sansMed text-base text-textPrimary">{name}</Text>
      <Text className="font-mono text-amount text-textPrimary">{amount}</Text>
    </View>
  )
}

export function NetWorthPicture() {
  return (
    <Card>
      <View className="gap-1">
        <Text className="font-sansMed text-sm text-textPrimary">Net worth</Text>
        <Text className="font-sansSemi text-2xl text-textPrimary">$48,250</Text>
      </View>
      <Row icon="wallet" color={categoryColors.transport} name="Checking" amount="$3,400" />
      <Row icon="cash" color={categoryColors.health} name="Savings" amount="$12,600" />
      <Row icon="trending-up" color={categoryColors.travel} name="Investments" amount="$33,100" />
      <Row icon="card" color={categoryColors.foodAndDrink} name="Credit card" amount="−$850" />
    </Card>
  )
}

const { foodAndDrink, transport, shopping, bills, entertainment } = categoryColors
/** What was spent most on each day, null for a day with nothing spent. */
const DAYS: (string | null)[] = [
  foodAndDrink, null, transport, foodAndDrink, shopping, entertainment, foodAndDrink,
  bills, foodAndDrink, null, transport, foodAndDrink, entertainment, shopping,
  null, foodAndDrink, transport, null, foodAndDrink, foodAndDrink, entertainment,
]
const LEGEND: [string, string][] = [
  ['Food', foodAndDrink],
  ['Transport', transport],
  ['Shopping', shopping],
  ['Fun', entertainment],
  ['Bills', bills],
]

export function CalendarPicture() {
  return (
    <Card>
      <View className="gap-2">
        {[0, 7, 14].map((start) => (
          <View key={start} className="flex-row gap-2">
            {DAYS.slice(start, start + 7).map((color, i) => (
              <View
                key={i}
                className="aspect-square flex-1 items-center justify-center rounded-md"
                style={{ backgroundColor: color ? hexToRgba(color, 0.22) : colors.surfaceRaised }}
              >
                <Text className="font-sansMed text-sm text-textPrimary">{start + i + 1}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>
      <View className="flex-row flex-wrap gap-x-4 gap-y-2">
        {LEGEND.map(([name, color]) => (
          <View key={name} className="flex-row items-center gap-2">
            <View className="h-3 w-3 rounded-full" style={{ backgroundColor: color }} />
            <Text className="font-sans text-sm text-textPrimary">{name}</Text>
          </View>
        ))}
      </View>
    </Card>
  )
}

function Budget({ name, color, spent, total }: { name: string; color: string; spent: number; total: number }) {
  return (
    <View className="gap-2">
      <View className="flex-row justify-between">
        <Text className="font-sansMed text-base text-textPrimary">{name}</Text>
        <Text className="font-mono text-amount text-textPrimary">
          ${spent} of ${total}
        </Text>
      </View>
      <View className="h-2 overflow-hidden rounded-full" style={{ backgroundColor: hexToRgba(color, 0.18) }}>
        <View className="h-2 rounded-full" style={{ backgroundColor: color, width: `${(spent / total) * 100}%` }} />
      </View>
    </View>
  )
}

export function BudgetPicture() {
  return (
    <Card>
      <Budget name="Food & Drink" color={categoryColors.foodAndDrink} spent={320} total={500} />
      <Budget name="Transport" color={categoryColors.transport} spent={90} total={150} />
      <Budget name="Shopping" color={categoryColors.shopping} spent={140} total={200} />
      <Budget name="Entertainment" color={categoryColors.entertainment} spent={45} total={120} />
    </Card>
  )
}

export function GroupPicture() {
  return (
    <Card>
      <Text className="font-sansSemi text-md text-textPrimary">Beach weekend</Text>
      <Row icon="bed" color={categoryColors.travel} name="Cabin" amount="$480" />
      <Row icon="restaurant" color={categoryColors.foodAndDrink} name="Dinner" amount="$120" />
      <Row icon="arrow-down" color={colors.income} name="Paid back by friends" amount="+$400" />
      <View className="h-px bg-border" />
      <View className="flex-row justify-between">
        <Text className="font-sansSemi text-base text-textPrimary">Your share</Text>
        <Text className="font-mono text-amount text-textPrimary">$200</Text>
      </View>
    </Card>
  )
}
