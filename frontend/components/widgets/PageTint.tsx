import { createContext, useContext } from 'react'
import { useWinterUi } from '@/hooks/useWinterUi'
import { newTabs, pageBackdrop, type PageTintName } from '@/constants/theme'

/**
 * The tint of the redesigned page this is on, or null anywhere else. Pieces shared with the current screens
 * (transaction rows, the Net Worth header) read it to know which way to look.
 */
export const PageTintContext = createContext<PageTintName | null>(null)

export function usePageTint(): PageTintName | null {
  return useContext(PageTintContext)
}

/** The colour at the top of the page, for the status bar and anything pinned under it. */
export function usePageTopColor(): string {
  return useTopColor(usePageTint())
}

/** The same for a page that sets its own tint, and so stands above it. */
export function useTopColor(tint: PageTintName | null): string {
  const isWinter = useWinterUi()
  if (!tint) return pageBackdrop.stops[0]
  return isWinter && tint === 'calendar' ? newTabs.winter.calendar : newTabs.tints[tint]
}

/** A card's look on Calendar's redesigned page, over its plain white and shadow; null anywhere else. */
export function useFrost(): typeof newTabs.frost | null {
  return usePageTint() === 'calendar' ? newTabs.frost : null
}
