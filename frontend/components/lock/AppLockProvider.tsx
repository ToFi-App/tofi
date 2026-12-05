import { createContext, useContext, type ReactNode } from 'react'
import { useAppLock, type AppLock } from '@/hooks/useAppLock'

const AppLockContext = createContext<AppLock>({ isLocked: false, isObscured: false, unlock: () => {} })

/**
 * Runs the app lock once for the whole app and shares its state. Every AppLockCover reads from
 * here — the root one and the one inside each modal — so they agree, and only one prompt is raised.
 */
export function AppLockProvider({ children }: { children: ReactNode }) {
  const lock = useAppLock()
  return <AppLockContext.Provider value={lock}>{children}</AppLockContext.Provider>
}

export function useAppLockState(): AppLock {
  return useContext(AppLockContext)
}
