import { Image, StyleSheet, Text, View } from 'react-native'
import { Button } from '@/components/ui/Button'
import { colors } from '@/constants/theme'
import { useAppLockState } from '@/components/lock/AppLockProvider'

/**
 * What covers ToFi while it is locked, or while iOS might snapshot it for the app switcher.
 *
 * Absolutely positioned over its parent, so it has to be the last child of whatever it covers:
 * the root stack, and the root of every modal (AppModal) — a native modal is its own window
 * above the root view, so a cover there alone would leave an open sheet showing.
 */
export function AppLockCover() {
  const { isLocked, isObscured, unlock } = useAppLockState()
  if (!isLocked && !isObscured) return null

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} className="items-center justify-center gap-6 px-8" accessibilityViewIsModal>
      <Image source={require('../../assets/icon.png')} style={{ width: 80, height: 80, borderRadius: 18 }} accessibilityIgnoresInvertColors />
      {isLocked ? (
        <View className="w-full items-center gap-6">
          <Text className="font-sansSemi text-lg" style={{ color: colors.textPrimary }}>
            ToFi is locked
          </Text>
          <View className="w-full max-w-[280px]">
            <Button label="Unlock" onPress={unlock} />
          </View>
        </View>
      ) : null}
    </View>
  )
}
