import { createContext, useContext } from 'react'

/** Set by GlassPane. Apart from it so a row can ask without loading the native glass modules. */
export const OnGlassContext = createContext(false)

/** Whether this is on a pane of glass, where a row or a header paints no background of its own. */
export function useIsOnGlass(): boolean {
  return useContext(OnGlassContext)
}
