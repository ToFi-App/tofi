import { useEffect, useState, type ComponentType } from 'react'
import { Pressable, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SkyBackdrop } from '@/components/subscription/SkyBackdrop'
import { TourPhone } from '@/components/tour/TourPhone'
import {
  CalendarScreen,
  GroupScreen,
  PaybacksScreen,
  PortfolioScreen,
  TradesScreen,
  TransfersScreen,
  type TourScreenProps,
} from '@/components/tour/TourScreens'
import { Button } from '@/components/ui/Button'
import { SwipeViews } from '@/components/ui/SwipeViews'
import { colors, hexToRgba, paywallType } from '@/constants/theme'

const PAGES: { title: string; body: string; Screen: ComponentType<TourScreenProps> }[] = [
  { title: 'Your month in color', body: 'Each day takes the colors of what you bought.', Screen: CalendarScreen },
  { title: 'Transfers don’t count', body: 'Moves between your accounts link themselves.', Screen: TransfersScreen },
  { title: 'Count only your share', body: 'What friends pay you back comes off the bill.', Screen: PaybacksScreen },
  { title: 'What the trip cost', body: 'The flight, the food and the paybacks, together.', Screen: GroupScreen },
  { title: 'All your investments', body: 'Every account, added up into one line.', Screen: PortfolioScreen },
  { title: 'Every buy and sell', body: 'Your trades, marked right on the price.', Screen: TradesScreen },
]

interface TourProps {
  /** The last page's button. */
  doneLabel: string
  onDone: () => void
  /** Leaves the tour from any page. */
  exits: { label: string; onPress: () => void }[]
}

/** What ToFi does, shown by the app itself: each page is a real screen on made-up data, playing as it's swiped to. */
export function Tour({ doneLabel, onDone, exits }: TourProps) {
  const insets = useSafeAreaInsets()
  const [index, setIndex] = useState(0)
  // Pages are heavy, so each is drawn only once it's next in line, and kept from then on.
  const [reached, setReached] = useState(1)
  useEffect(() => setReached((current) => Math.max(current, index + 2)), [index])
  const isLast = index === PAGES.length - 1

  return (
    <View className="flex-1">
      <SkyBackdrop />
      <View className="flex-1" style={{ paddingTop: insets.top }}>
        <View className={`flex-row px-5 pt-2 ${exits.length > 1 ? 'justify-between' : 'justify-end'}`}>
          {exits.map(({ label, onPress }) => (
            <Pressable key={label} onPress={onPress} hitSlop={12} accessibilityRole="button">
              <Text className="font-sansMed text-base text-textPrimary">{label}</Text>
            </Pressable>
          ))}
        </View>

        <SwipeViews index={index} onIndexChange={setIndex}>
          {PAGES.map(({ title, body, Screen }, i) => (
            // Every page stays mounted, so without this a screen reader would read all of them at once.
            <View key={title} className="flex-1 overflow-hidden" accessibilityElementsHidden={i !== index}>
              <View className="gap-2 px-5 pb-6 pt-4">
                <Text
                  accessibilityRole="header"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  className="text-center text-textPrimary"
                  style={paywallType.tourTitle}
                >
                  {title}
                </Text>
                <Text className="text-center font-sans text-base text-textPrimary">{body}</Text>
              </View>
              {i < reached ? (
                <TourPhone>
                  <Screen isPlaying={i === index} />
                </TourPhone>
              ) : null}
            </View>
          ))}
        </SwipeViews>
      </View>

      {/* Over the foot of the phone, which fades out under it. */}
      <View pointerEvents="box-none" className="absolute bottom-0 left-0 right-0">
        <LinearGradient
          pointerEvents="none"
          colors={[hexToRgba(colors.surface, 0), colors.surface]}
          style={{ height: 56 }}
        />
        <View className="gap-4 bg-surface px-5" style={{ marginTop: -1, paddingBottom: Math.max(insets.bottom, 16) }}>
          <View className="flex-row justify-center gap-2" accessible accessibilityLabel={`Page ${index + 1} of ${PAGES.length}`}>
            {PAGES.map(({ title }, i) => (
              <View
                key={title}
                className="h-2 rounded-full"
                style={{ width: i === index ? 20 : 8, backgroundColor: i === index ? colors.primary : colors.borderStrong }}
              />
            ))}
          </View>
          <Button size="large" label={isLast ? doneLabel : 'Next'} onPress={() => (isLast ? onDone() : setIndex(index + 1))} />
        </View>
      </View>
    </View>
  )
}
