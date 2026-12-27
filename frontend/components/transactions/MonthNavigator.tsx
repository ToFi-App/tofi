import { useRef, useState } from 'react'
import { Ionicons } from '@expo/vector-icons'
import { Dimensions, Pressable, Text, View, type ViewInstance } from 'react-native'
import { AppModal } from '@/components/ui/AppModal'
import { colors, hexToRgba, shadow } from '@/constants/theme'
import { HeroGlass, useHeroInk } from '@/components/ui/HeroGlass'
import { currentMonth, monthLabel, type YearMonth } from '@/lib/transactions/filterByMonth'
import { haptics } from '@/lib/ui/haptics'

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const POPOVER_WIDTH = 264
const SCREEN_MARGIN = 12

interface MonthNavigatorProps {
  month: YearMonth
  onPrevious: () => void
  onNext: () => void
  /** Jump straight to a month/year picked from the label's popover. */
  onSelect: (month: YearMonth) => void
  /** 'title' draws the month as the page's large title, left-aligned, with the step arrows at the
   *  right — for a screen whose whole subject is the month. The title still opens the picker, but
   *  carries no chevron of its own: beside the arrows it was one mark too many. Defaults to the
   *  compact centred control. 'header' is that control left-aligned and a step larger, arrows hugging
   *  the month, to lead a header row as the screen's heading. 'pill' is the month alone, short ("Nov 2026"), in a frosted
   *  capsule with a chevron, for the centre of Home's header on its mint top section: it only opens the
   *  picker, and steps by month from the collapsed bar's arrows. */
  variant?: 'inline' | 'title' | 'header' | 'pill'
  /** 'inverse' draws the title and arrows white, for a header on the brand colour. */
  tone?: 'default' | 'inverse'
  /**
   * When given, only these months can be picked ("2026-06"): the rest stay in the grid, so it keeps
   * its shape, but fade and ignore taps. The Calendar passes the months its filter matches.
   */
  availableMonths?: Set<string>
}

export function MonthNavigator({
  month,
  onPrevious,
  onNext,
  onSelect,
  variant = 'inline',
  tone = 'default',
  availableMonths,
}: MonthNavigatorProps) {
  const labelRef = useRef<ViewInstance>(null)
  const heroInk = useHeroInk()
  // Popover position in window coordinates, null while closed. A small anchored card keeps a
  // quick month hop lightweight — a bottom sheet reads as a whole task, this reads as a menu.
  const [anchor, setAnchor] = useState<{ left: number; top: number } | null>(null)
  // The popover browses years without committing until a month is tapped, so its year is
  // deliberately separate state from the applied `month`, re-seeded on every open.
  const [pickerYear, setPickerYear] = useState(month.year)
  const today = currentMonth()

  function openPicker() {
    setPickerYear(month.year)
    labelRef.current?.measureInWindow((x, y, width, height) => {
      const screenWidth = Dimensions.get('window').width
      const centered = x + width / 2 - POPOVER_WIDTH / 2
      const left = Math.min(Math.max(centered, SCREEN_MARGIN), screenWidth - POPOVER_WIDTH - SCREEN_MARGIN)
      setAnchor({ left, top: y + height + 8 })
    })
  }

  function close() {
    setAnchor(null)
  }

  const isTitle = variant === 'title'
  const isInverse = tone === 'inverse'
  const arrowColor = isInverse ? hexToRgba(colors.textInverse, 0.72) : colors.textSecondary
  const previous = (
    <Pressable
      onPress={() => {
        haptics.select()
        onPrevious()
      }}
      accessibilityLabel="Previous month" hitSlop={8}>
      <Ionicons name="chevron-back" size={20} color={arrowColor} />
    </Pressable>
  )
  const next = (
    <Pressable
      onPress={() => {
        haptics.select()
        onNext()
      }}
      accessibilityLabel="Next month" hitSlop={8}>
      <Ionicons name="chevron-forward" size={20} color={arrowColor} />
    </Pressable>
  )

  return (
    <>
      {variant === 'pill' ? (
        <Pressable
          ref={labelRef}
          onPress={openPicker}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={`${monthLabel(month)}. Select month and year`}
        >
          {({ pressed }) => (
            <HeroGlass
              interactive
              style={{
                height: 36,
                borderRadius: 18,
                paddingLeft: 16,
                paddingRight: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                opacity: pressed ? 0.7 : 1,
              }}
            >
              <Text className="font-sansSemi text-sm" style={{ color: heroInk }} numberOfLines={1}>
                {`${MONTH_SHORT[month.month - 1]} ${month.year}`}
              </Text>
              <Ionicons name="chevron-down" size={15} color={heroInk} />
            </HeroGlass>
          )}
        </Pressable>
      ) : isTitle ? (
        <View className="flex-row items-center justify-between">
          <Pressable
            ref={labelRef}
            onPress={openPicker}
            accessibilityRole="header"
            accessibilityLabel={`${monthLabel(month)}. Select month and year`}
            hitSlop={8}
            className="shrink flex-row items-center gap-1.5"
          >
            <Text
              className="shrink font-display text-xl"
              style={{ color: isInverse ? colors.textInverse : colors.textPrimary }}
              numberOfLines={1}
            >
              {monthLabel(month)}
            </Text>
          </Pressable>
          <View className="flex-row items-center gap-5">
            {previous}
            {next}
          </View>
        </View>
      ) : (
        <View className={variant === 'header' ? 'shrink flex-row items-center gap-2' : 'flex-row items-center justify-center gap-4'}>
          {previous}
          <Pressable
            ref={labelRef}
            onPress={openPicker}
            accessibilityLabel="Select month and year"
            hitSlop={8}
            className="flex-row items-center gap-1"
          >
            <Text
              // A step larger leading a header row, where it is the screen's heading rather than a
              // control under one.
              className={variant === 'header' ? 'font-sansSemi text-md' : 'font-sansSemi text-base'}
              style={{ color: isInverse ? colors.textInverse : colors.textPrimary }}
            >
              {monthLabel(month)}
            </Text>
            {/* No chevron leading a header: the arrows already flank the month, and a third mark in a
                full row crowded it — the same call as the title variant's. The month still opens the
                picker. */}
            {variant === 'header' ? null : <Ionicons name="chevron-down" size={13} color={arrowColor} />}
          </Pressable>
          {next}
        </View>
      )}

      <AppModal transparent visible={anchor != null} animationType="fade" onRequestClose={close}>
        {/* Full-screen backdrop: any tap outside the card dismisses. Kept transparent — the
            popover is a passing menu, and dimming the screen would make it as heavy as the
            sheet it replaced. */}
        <Pressable style={{ flex: 1 }} onPress={close} accessibilityLabel="Dismiss month picker">
          {anchor ? (
            <Pressable
              // Swallows taps so presses inside the card don't bubble to the backdrop.
              onPress={() => {}}
              style={[
                {
                  position: 'absolute',
                  left: anchor.left,
                  top: anchor.top,
                  width: POPOVER_WIDTH,
                  backgroundColor: colors.surface,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: colors.border,
                  paddingHorizontal: 8,
                  paddingVertical: 8,
                },
                shadow.md,
              ]}
            >
              <View className="flex-row items-center justify-between px-2 pb-2">
                <Pressable onPress={() => setPickerYear((year) => year - 1)} accessibilityLabel="Previous year" hitSlop={8}>
                  <Ionicons name="chevron-back" size={18} color={colors.textSecondary} />
                </Pressable>
                <Text className="font-sansSemi text-base text-textPrimary">{pickerYear}</Text>
                <Pressable onPress={() => setPickerYear((year) => year + 1)} accessibilityLabel="Next year" hitSlop={8}>
                  <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                </Pressable>
              </View>

              <View className="flex-row flex-wrap">
                {MONTH_SHORT.map((name, index) => {
                  const value = index + 1
                  const isSelected = pickerYear === month.year && value === month.month
                  const isCurrent = pickerYear === today.year && value === today.month
                  const isAvailable =
                    !availableMonths || availableMonths.has(`${pickerYear}-${String(value).padStart(2, '0')}`)
                  return (
                    <View key={name} style={{ width: '33.33%', padding: 3 }}>
                      <Pressable
                        onPress={() => {
                          if (!isSelected) haptics.select()
                          onSelect({ year: pickerYear, month: value })
                          close()
                        }}
                        disabled={!isAvailable}
                        accessibilityLabel={`${name} ${pickerYear}`}
                        accessibilityState={{ disabled: !isAvailable }}
                        className="items-center rounded-lg py-2"
                        style={{
                          opacity: isAvailable || isSelected ? 1 : 0.3,
                          backgroundColor: isSelected ? colors.primary : 'transparent',
                          // The current calendar month stays findable while browsing other years.
                          borderWidth: 1,
                          borderColor: isCurrent && !isSelected ? colors.primary : 'transparent',
                        }}
                      >
                        <Text
                          className="font-sansMed text-sm"
                          style={{ color: isSelected ? colors.surface : colors.textPrimary }}
                        >
                          {name}
                        </Text>
                      </Pressable>
                    </View>
                  )
                })}
              </View>
            </Pressable>
          ) : null}
        </Pressable>
      </AppModal>
    </>
  )
}
