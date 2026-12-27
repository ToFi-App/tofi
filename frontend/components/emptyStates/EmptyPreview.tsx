import type { ReactNode } from 'react'
import { StyleSheet, Text, View, type DimensionValue } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { SafeAreaView } from 'react-native-safe-area-context'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { borderRadius, colors, hexToRgba, pageBackdrop } from '@/constants/theme'

const PAGE = pageBackdrop.stops[0]

interface EmptyPreviewProps {
  /** The page as it looks with data, its figures drawn as Bones. */
  preview: ReactNode
  title: string
  message: string
  /** The one way out of the empty state: a label and what it does, or a button of the caller's own. */
  action: { label: string; onPress: () => void; loading?: boolean } | ReactNode
}

/**
 * A page with nothing on it yet: a still outline of what will be there, fading out above a card
 * that says what to do about it. Still on purpose: a shimmer would say it's loading. The outline is hidden from
 * VoiceOver, which goes straight to the message.
 */
export function EmptyPreview({ preview, title, message, action }: EmptyPreviewProps) {
  return (
    <View className="flex-1">
      <View className="flex-1 overflow-hidden" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {/* Out of the layout, so a preview taller than the space is cut by the fade, not squeezed. */}
        <View style={styles.top}>{preview}</View>
        <LinearGradient colors={[hexToRgba(PAGE, 0), PAGE]} style={styles.fade} />
      </View>
      <SafeAreaView edges={['bottom']}>
        {/* A card like the ones in the outline, so the message is part of the page and not a banner under it. */}
        <View className="px-5 pb-4">
          <Card radius={borderRadius.xl} style={{ padding: 16, gap: 16 }}>
            <View className="gap-1">
              <Text className="font-sansSemi text-md text-textPrimary" accessibilityRole="header">
                {title}
              </Text>
              <Text className="font-sans text-sm leading-5 text-textPrimary">{message}</Text>
            </View>
            {isAction(action) ? <Button label={action.label} onPress={action.onPress} loading={action.loading} /> : action}
          </Card>
        </View>
        <TabBarSpacer />
      </SafeAreaView>
    </View>
  )
}

function isAction(action: EmptyPreviewProps['action']): action is { label: string; onPress: () => void; loading?: boolean } {
  return typeof action === 'object' && action !== null && 'onPress' in action
}

/** A rounded bar where a figure or a name will be. */
export function Bone({ width, height = 10, color = colors.border }: { width: DimensionValue; height?: number; color?: string }) {
  return <View style={{ width, height, borderRadius: height / 2, backgroundColor: color }} />
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  fade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '55%' },
})
