interface FirstSync {
  /** Linked banks, which the sync covers. Apple accounts aren't among them. */
  bankCount: number
  /** Bank transactions already on the phone. Apple Card rows don't count: they arrive on their own. */
  bankTransactionCount: number
  sync: { isSyncing: boolean; completedAt: number; error: Error | null }
}

/**
 * Whether the first download of bank transactions is still to come, as right after signing in. Until it
 * lands every total would be wrong, not just old. With anything already on the phone, that is shown and
 * the sync updates it.
 */
export function isAwaitingFirstSync({ bankCount, bankTransactionCount, sync }: FirstSync): boolean {
  if (bankCount === 0 || bankTransactionCount > 0) return false
  // The sync starts just after the accounts arrive, so there is a moment when it hasn't begun.
  const hasNotStarted = sync.completedAt === 0 && !sync.error
  return sync.isSyncing || hasNotStarted
}
