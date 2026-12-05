// Module scope rather than state: a system sheet makes the app inactive, and the lock's AppState
// listener has to know, at that instant, that the inactive event is ToFi's own doing. No native
// imports, so the permission helpers that background tasks load can use it freely — native work
// that has to happen around a prompt registers itself through setSystemPromptHook instead.
let openCount = 0

interface SystemPromptHook {
  /** Runs before the first of any overlapping prompts is raised. */
  before: () => Promise<void>
  /** Runs once the last of them has closed. */
  after: () => Promise<void>
}

let hook: SystemPromptHook | null = null

export function setSystemPromptHook(next: SystemPromptHook | null): void {
  hook = next
}

/** True while a system sheet ToFi itself raised (Face ID, a permission prompt) is on screen. */
export function isSystemPromptOpen(): boolean {
  return openCount > 0
}

/**
 * Runs something that raises a system sheet, marking it as ToFi's own so the lock doesn't hide
 * the app for the moment the sheet makes it inactive.
 */
export async function whileSystemPromptOpen<T>(run: () => Promise<T>): Promise<T> {
  openCount += 1
  if (openCount === 1) await hook?.before().catch(() => {})
  try {
    return await run()
  } finally {
    openCount -= 1
    if (openCount === 0) await hook?.after().catch(() => {})
  }
}
