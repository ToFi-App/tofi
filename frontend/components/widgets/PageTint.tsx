import { createContext, useContext } from 'react'
import { StyleSheet } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { newTabs, pageBackdrop, type PageTintName } from '@/constants/theme'

/**
 * The tint of the redesigned page this is on, or null anywhere else. Pieces shared with the current screens
 * (calendar days, transaction rows, the Net Worth header) read it to know which way to look.
 */
export const PageTintContext = createContext<PageTintName | null>(null)

export function usePageTint(): PageTintName | null {
  return useContext(PageTintContext)
}

/** The colour at the top of the page, for the status bar and anything pinned under it. */
export function usePageTopColor(): string {
  const tint = usePageTint()
  return tint ? newTabs.tints[tint][0] : pageBackdrop.stops[0]
}

/** The page itself: its colour at the top, settling to nearly white by the middle. */
export function PageTint({ tint }: { tint: PageTintName }) {
  return <LinearGradient pointerEvents="none" colors={newTabs.tints[tint]} locations={[0, 0.3, 0.65]} style={StyleSheet.absoluteFill} />
}
