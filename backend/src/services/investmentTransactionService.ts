import { plaidCredentialRepository } from '../repositories/plaidCredentialRepository.js'
import { plaidItemRepository } from '../repositories/plaidItemRepository.js'
import { createPlaidClient } from '../lib/plaid/client.js'
import { plaidErrorOf, plaidItemErrorDetail } from '../lib/plaid/errors.js'
import {
  investmentRepository,
  type InvestmentFetchDiagnostics,
  type InvestmentTransaction,
} from '../repositories/investmentRepository.js'
import { isDiagnosedInstitution, reportDroppedInvestmentRows } from '../lib/observability/droppedInvestmentRowsDiagnostic.js'
import { preconditionError } from '../trpc/errors.js'

export interface InvestmentTransactionItemError {
  itemId: string
  message: string
  /** Plaid's error_code. PRODUCTS_NOT_SUPPORTED and ADDITIONAL_CONSENT_REQUIRED both land here
   *  and only one of them is worth ever telling the user about. */
  errorCode?: string
}

export interface InvestmentTransactionResult {
  /** Keyed by item id because the client caches per item (investment-transfers:<itemId>). */
  byItem: Record<string, InvestmentTransaction[]>
  itemErrors: InvestmentTransactionItemError[]
}

export const investmentTransactionService = {
  async fetch(userId: string, startDate: string, endDate: string): Promise<InvestmentTransactionResult> {
    const creds = await plaidCredentialRepository.getDecrypted(userId)
    if (!creds) throw preconditionError('No Plaid credentials saved for this user.')
    const client = createPlaidClient(creds.clientId, creds.secret, creds.environment)
    const items = await plaidItemRepository.listDecryptedTokens(userId)

    const byItem: Record<string, InvestmentTransaction[]> = {}
    const itemErrors: InvestmentTransactionItemError[] = []

    for (const item of items) {
      // TEMPORARY: see droppedInvestmentRowsDiagnostic. Schwab items only.
      const diagnostics: InvestmentFetchDiagnostics | undefined = isDiagnosedInstitution(item.institutionName)
        ? { fetched: 0, kept: 0, keptShapes: [], nearMisses: [] }
        : undefined
      try {
        byItem[item.itemId] = await investmentRepository.getTransactions(
          client,
          item.accessToken,
          startDate,
          endDate,
          diagnostics,
        )
        // Awaited because the serverless invocation can freeze once the response is sent.
        if (diagnostics) {
          await reportDroppedInvestmentRows({ userId, itemId: item.itemId, institutionName: item.institutionName, diagnostics })
        }
      } catch (err) {
        // Institutions without the investments product (PRODUCTS_NOT_SUPPORTED) and items
        // linked before optional_products was added (ADDITIONAL_CONSENT_REQUIRED) both land
        // here. Isolated per item, matching transactionSyncService: the outflow on the other
        // side simply stays counted, which is the safe direction.
        itemErrors.push({
          itemId: item.itemId,
          ...plaidItemErrorDetail(err, 'Could not load investment activity.'),
        })
        // A failed fetch is the likeliest way a Schwab leg never arrives, so it is logged too —
        // otherwise it reads the same as the user never opening the app.
        if (diagnostics) {
          const { errorCode, errorType } = plaidErrorOf(err)
          await reportDroppedInvestmentRows({
            userId,
            itemId: item.itemId,
            institutionName: item.institutionName,
            diagnostics,
            fetchError: { errorCode: errorCode ?? null, errorType: errorType ?? null },
          })
        }
      }
    }

    // Relay only — nothing here is written to a table.
    return { byItem, itemErrors }
  },
}
