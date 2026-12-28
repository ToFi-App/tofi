import { createContext, useContext } from 'react'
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
  const tint = usePageTint()
  return tint ? newTabs.tints[tint] : pageBackdrop.stops[0]
}

/** A card's look on Calendar's redesigned page, over its plain white and shadow; null anywhere else. */
export function useFrost(): typeof newTabs.frost | null {
  return usePageTint() === 'calendar' ? newTabs.frost : null
}
