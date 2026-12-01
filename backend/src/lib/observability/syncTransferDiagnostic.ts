import type { AccountBase, Transaction } from 'plaid'
import { sendToAxiom } from './axiom.js'

/**
 * TEMPORARY — remove once the Chase -> Schwab report is explained.
 *
 * The /investments diagnostic (droppedInvestmentRowsDiagnostic) showed Plaid returning no
 * investment rows at all for the affected Schwab item, so the deposit leg is not arriving that
 * way. This asks the other question: does it arrive through /transactions/sync, and what does the
 * Chase leg look like when it leaves?
 *
 * For Schwab and Chase items only, each sync logs one event per item with, grouped by shape:
 *  - every row on an investment or brokerage-cash account (where a Schwab deposit would land);
 *  - every transfer-tagged row (PFC primary TRANSFER_IN / TRANSFER_OUT) on any account, which
 *    covers the Chase outflow.
 * A shape is account type/subtype + PFC detailed code + sign + pending. Plus the item's account
 * types and added/modified/removed counts.
 *
 * /transactions/sync is a delta: after the first full drain an item only returns what changed
 * since the last cursor. So this sees a transfer when it first syncs, not old history.
 *
 * Shapes and counts only: no amounts, merchant names, dates or transaction/account ids. Never
 * throws.
 */
export function isSyncDiagnosedInstitution(institutionName: string): boolean {
  return /schwab|chase/i.test(institutionName)
}

type SyncPage = { accounts?: AccountBase[]; added: Transaction[]; modified: Transaction[]; removed: unknown[] }

function isBrokerageLike(account: AccountBase | undefined): boolean {
  if (!account) return false
  return account.type === 'investment' || account.type === 'brokerage' || account.subtype === 'cash management'
}

export function createSyncShapeCollector() {
  const accountById = new Map<string, AccountBase>()
  let added = 0
  let modified = 0
  let removed = 0
  const shapes: Record<string, number> = {}

  function record(txn: Transaction, change: 'added' | 'modified') {
    const account = accountById.get(txn.account_id)
    const pfc = txn.personal_finance_category?.detailed ?? null
    const transferTagged = pfc?.startsWith('TRANSFER_IN') || pfc?.startsWith('TRANSFER_OUT')
    if (!isBrokerageLike(account) && !transferTagged) return
    const accountShape = account ? `${account.type}/${account.subtype ?? 'none'}` : 'unknown-account'
    // Plaid convention on /transactions: positive is money leaving the account.
    const sign = txn.amount > 0 ? 'out' : txn.amount < 0 ? 'in' : 'zero'
    const key = `${change} ${accountShape} pfc=${pfc ?? 'none'} sign=${sign} pending=${txn.pending}`
    shapes[key] = (shapes[key] ?? 0) + 1
  }

  return {
    addPage(page: SyncPage): void {
      try {
        for (const account of page.accounts ?? []) accountById.set(account.account_id, account)
        added += page.added.length
        modified += page.modified.length
        removed += page.removed.length
        for (const txn of page.added) record(txn, 'added')
        for (const txn of page.modified) record(txn, 'modified')
      } catch {
        // Diagnostics must never fail the sync they ride on.
      }
    },

    async report(input: {
      userId: string
      itemId: string
      institutionName: string
      initialSync: boolean
      fetchError?: { errorCode: string | null; errorType: string | null }
    }): Promise<void> {
      try {
        const accountShapes: Record<string, number> = {}
        for (const account of accountById.values()) {
          const key = `${account.type}/${account.subtype ?? 'none'}`
          accountShapes[key] = (accountShapes[key] ?? 0) + 1
        }
        const event = {
          _time: new Date().toISOString(),
          level: 'warn',
          service: 'tofi-backend',
          env: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'development',
          msg: 'transactions.sync transfer shapes for a diagnosed institution',
          diagnostic: 'sync-transfer-shapes',
          userId: input.userId,
          itemId: input.itemId,
          institutionName: input.institutionName,
          // True when this sync started from an empty cursor: a full history drain, not a delta.
          initialSync: input.initialSync,
          // Plaid's code only, never its message. 'none' rather than null: Axiom drops null fields.
          fetchErrorCode: input.fetchError ? (input.fetchError.errorCode ?? 'non-plaid-error') : 'none',
          fetchErrorType: input.fetchError?.errorType ?? 'none',
          added,
          modified,
          removed,
          accountShapes,
          transferShapes: shapes,
        }
        // stdout for live tail; Axiom for the copy that outlasts Vercel's hour of logs.
        console.warn(JSON.stringify(event))
        await sendToAxiom([event])
      } catch {
        // Diagnostics must never fail the sync they ride on.
      }
    },
  }
}
