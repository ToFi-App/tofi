import type { InvestmentFetchDiagnostics } from '../../repositories/investmentRepository.js'
import { sendToAxiom } from './axiom.js'

/**
 * TEMPORARY — remove once the Chase -> Schwab report is explained.
 *
 * A Chase -> Schwab transfer stays counted as spending with not even a "possible transfer"
 * suggestion, which means the app never receives a pairable Schwab leg. The likeliest place it is
 * lost is getTransactions' cash-transfer filter: a deposit Plaid files against a cash-equivalent
 * security, or with a quantity, or under an unlisted type/subtype, is dropped before the client.
 *
 * For Schwab items only, this records how many investment rows Plaid returned, how many survived
 * the filter, and — grouped by shape — the dropped rows that look like transfers and which check
 * dropped them. Zero fetched rows is itself an answer (Schwab not reporting through /investments).
 *
 * Shapes and counts only: no amounts, names, dates or transaction ids. Never throws.
 */
export function isDiagnosedInstitution(institutionName: string): boolean {
  return /schwab/i.test(institutionName)
}

export async function reportDroppedInvestmentRows(input: {
  userId: string
  itemId: string
  institutionName: string
  diagnostics: InvestmentFetchDiagnostics
}): Promise<void> {
  try {
    const { userId, itemId, institutionName, diagnostics } = input
    const nearMissShapes: Record<string, number> = {}
    for (const row of diagnostics.nearMisses) {
      const key = `${row.type}/${row.subtype} rejectedBy=${row.rejectedBy} security=${row.hasSecurity} quantity=${row.hasQuantity} sign=${row.sign}`
      nearMissShapes[key] = (nearMissShapes[key] ?? 0) + 1
    }
    const keptShapes: Record<string, number> = {}
    for (const row of diagnostics.keptShapes) {
      const key = `${row.subtype} sign=${row.sign}`
      keptShapes[key] = (keptShapes[key] ?? 0) + 1
    }
    const event = {
      _time: new Date().toISOString(),
      level: 'warn',
      service: 'tofi-backend',
      env: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'development',
      msg: 'investments.transactions filter result for a diagnosed institution',
      diagnostic: 'dropped-investment-rows',
      userId,
      itemId,
      institutionName,
      fetched: diagnostics.fetched,
      kept: diagnostics.kept,
      keptShapes,
      nearMisses: diagnostics.nearMisses.length,
      nearMissShapes,
    }
    // stdout for live tail; Axiom for the copy that outlasts Vercel's hour of logs.
    console.warn(JSON.stringify(event))
    await sendToAxiom([event])
  } catch {
    // Diagnostics must never fail the request they ride on.
  }
}
