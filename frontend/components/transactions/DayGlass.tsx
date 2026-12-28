import { StyleSheet, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { DayShade } from '@/components/transactions/DayShade'
import { newTabs } from '@/constants/theme'
import type { CalendarShade, DayHeat, DaySquare } from '@/lib/transactions/daySquares'

interface DayGlassProps {
  id: string
  squares: DaySquare[]
  heat: DayHeat
  mode: CalendarShade
  /** Of the day it fills, inside that one's border. */
  radius: number
}

/**
 * A day's shade as a small pane of coloured glass, on the redesigned Calendar: light across its top corner and along its
 * rim, with a little of the hills still coming through. Drawn, not blurred, since a month has thirty. Nothing for a day
 * with no shade.
 */
export function DayGlass({ id, squares, heat, mode, radius }: DayGlassProps) {
  if (heat.intensity <= 0) return null
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden', backgroundColor: newTabs.dayGlass.base }]}>
      <DayShade id={id} squares={squares} heat={heat} mode={mode} />
      <LinearGradient colors={newTabs.dayGlass.sheen} locations={[0, 0.45, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.7, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 1, borderColor: newTabs.dayGlass.rim }]} />
    </View>
  )
}
