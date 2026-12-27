import { REMOVAL_GRACE_MS } from '../lib/subscriptions/limits.js'
import { plaidItemRepository } from '../repositories/plaidItemRepository.js'
import { subscriptionRepository } from '../repositories/subscriptionRepository.js'
import { plaidRemovalService } from './plaidRemovalService.js'
import { subscriptionService } from './subscriptionService.js'

export interface CleanupReport {
  /** False when this run only counted. */
  removing: boolean
  /** Users whose plan ended long enough ago. */
  users: number
  /** Their connections: removed, or only counted. */
  connections: number
  /** Users whose plan turned out to be running or recent, so were left alone. */
  renewed: number
  failed: number
}

/** Ends the billing for connections on ToFi's key once their user's plan has been over for a while. */
export const connectionCleanupService = {
  /** Safe to run twice at once: removing a connection that is already gone counts as done. */
  async run({ remove }: { remove: boolean }): Promise<CleanupReport> {
    const endedBefore = new Date(Date.now() - REMOVAL_GRACE_MS)
    const report: CleanupReport = { removing: remove, users: 0, connections: 0, renewed: 0, failed: 0 }

    for (const userId of await subscriptionRepository.listEndedWithConnections(endedBefore)) {
      try {
        // A renewal whose webhook never arrived must not cost someone their banks.
        await subscriptionService.refresh(userId)
        const subscription = await subscriptionRepository.get(userId)
        if (!subscription || subscription.expiresAt > endedBefore) {
          report.renewed++
          continue
        }
        report.users++
        const items = await plaidItemRepository.listAllDecryptedTokens(userId)
        for (const item of items.filter((i) => i.usesTofiKey)) {
          try {
            if (remove) await plaidRemovalService.remove(userId, item)
            report.connections++
          } catch {
            report.failed++
          }
        }
      } catch {
        report.failed++
      }
    }
    return report
  },
}
