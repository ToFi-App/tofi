import { useState, type ComponentType } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { BudgetPicture, CalendarPicture, GroupPicture, NetWorthPicture } from '@/components/tour/TourPictures'
import { Button } from '@/components/ui/Button'
import { SwipeViews } from '@/components/ui/SwipeViews'
import { colors } from '@/constants/theme'

const PAGES: { title: string; body: string; Picture: ComponentType }[] = [
  { title: 'All your money in one place', body: 'Banks, cards and investments add up to one number.', Picture: NetWorthPicture },
  { title: 'See where each day went', body: 'Every day takes the color of what you spent most on.', Picture: CalendarPicture },
  { title: 'Know what’s left to spend', body: 'Set a budget for each category and watch it as you go.', Picture: BudgetPicture },
  { title: 'Count only your share', body: 'Group a trip or a dinner, and what friends pay back comes off your spending.', Picture: GroupPicture },
]

/** What ToFi does, a page to swipe at a time. The last page's button is `doneLabel`. */
export function Tour({ doneLabel, onDone }: { doneLabel: string; onDone: () => void }) {
  const [index, setIndex] = useState(0)
  const isLast = index === PAGES.length - 1

  return (
    <View className="flex-1">
      <View className="flex-1">
        <SwipeViews index={index} onIndexChange={setIndex}>
          {PAGES.map(({ title, body, Picture }, i) => (
            <ScrollView
              key={title}
              contentContainerStyle={{ flexGrow: 1 }}
              contentContainerClassName="justify-center gap-8 px-5 py-6"
              // Every page stays mounted, so without this a screen reader would read all four at once.
              accessibilityElementsHidden={i !== index}
            >
              <View accessible={false} accessibilityElementsHidden>
                <Picture />
              </View>
              <View className="gap-2">
                <Text accessibilityRole="header" className="font-sansSemi text-xl text-textPrimary">
                  {title}
                </Text>
                <Text className="font-sans text-base leading-6 text-textPrimary">{body}</Text>
              </View>
            </ScrollView>
          ))}
        </SwipeViews>
      </View>

      <View className="gap-5 px-5 pb-4 pt-2">
        <View className="flex-row justify-center gap-2" accessible accessibilityLabel={`Page ${index + 1} of ${PAGES.length}`}>
          {PAGES.map(({ title }, i) => (
            <View key={title} className="h-2 w-2 rounded-full" style={{ backgroundColor: i === index ? colors.primary : colors.borderStrong }} />
          ))}
        </View>
        <Button label={isLast ? doneLabel : 'Next'} onPress={() => (isLast ? onDone() : setIndex(index + 1))} />
      </View>
    </View>
  )
}
