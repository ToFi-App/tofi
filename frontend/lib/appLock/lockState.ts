/**
 * When the app lock covers ToFi, as a pure state machine so the rules live apart from the
 * React and AppState wiring in `useAppLock`.
 *
 * Two different reasons to cover the screen:
 * - `isLocked`: the user has to authenticate before they see anything.
 * - `isObscured`: the app is inactive (app switcher, Control Center, notification shade), so
 *   iOS may snapshot it. Hidden, but nothing to unlock.
 *
 * `pendingPrompt` is what keeps a cancelled Face ID sheet from coming straight back: only a cold
 * start or a trip to the background queues a prompt, so the inactive→active bounce of the sheet
 * itself — or of Control Center — never asks again on its own. After a cancel, the cover's
 * Unlock button is the way back in.
 */
export interface LockState {
  isLocked: boolean
  isObscured: boolean
  pendingPrompt: boolean
}

export interface LockContext {
  enabled: boolean
  signedIn: boolean
  /** True while a system sheet ToFi raised (Face ID, a permission prompt) is up; it makes the app inactive. */
  isPromptOpen: boolean
}

export type LockEvent =
  | { type: 'appState'; next: 'active' | 'background' | 'inactive' }
  | { type: 'promptStarted' }
  | { type: 'unlocked' }
  /** The setting or the session changed; the context carries the new values. */
  | { type: 'contextChanged' }

/**
 * Locked from the first frame when the setting is on, before the session has loaded: better to
 * drop a lock a beat later for a signed-out user than to show a balance before it lands.
 */
export function initialLockState(enabled: boolean): LockState {
  return { isLocked: enabled, isObscured: false, pendingPrompt: enabled }
}

export function nextLockState(state: LockState, event: LockEvent, ctx: LockContext): LockState {
  switch (event.type) {
    case 'appState':
      if (event.next === 'background') {
        const shouldLock = ctx.enabled && ctx.signedIn
        return {
          isLocked: state.isLocked || shouldLock,
          isObscured: state.isObscured,
          pendingPrompt: state.pendingPrompt || shouldLock,
        }
      }
      if (event.next === 'inactive') {
        // Hiding in the switcher is part of the lock, so it only happens with the lock on.
        const shouldObscure = ctx.enabled && ctx.signedIn && !ctx.isPromptOpen
        return shouldObscure ? { ...state, isObscured: true } : state
      }
      return { ...state, isObscured: false }

    case 'promptStarted':
      return { ...state, pendingPrompt: false }

    case 'unlocked':
      return { ...state, isLocked: false, pendingPrompt: false }

    case 'contextChanged': {
      // Only ever drops a lock. Signing in already proved who this is, and turning the setting on
      // took a Face ID check, so neither should lock the screen out from under the user.
      const canStayLocked = ctx.enabled && ctx.signedIn
      return {
        ...state,
        isLocked: state.isLocked && canStayLocked,
        pendingPrompt: state.pendingPrompt && canStayLocked,
      }
    }
  }
}
