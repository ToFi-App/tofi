import { useState, useSyncExternalStore } from 'react'
import { createScrollPosition, type ScrollPosition } from '@/lib/ui/scrollPosition'

/** A page's scroll position, to feed from its scroll view and hand to what follows it. */
export function useScrollPosition(): ScrollPosition {
  return useState(createScrollPosition)[0]
}

/** Whether the page is scrolled past `offset`. Draws its caller again only when that turns, not on every scroll. */
export function useIsScrolledPast(position: ScrollPosition, offset: number): boolean {
  const isPast = () => position.get() > offset
  return useSyncExternalStore(position.subscribe, isPast, isPast)
}
