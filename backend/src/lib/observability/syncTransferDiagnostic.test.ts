import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AccountBase, Transaction } from 'plaid'

vi.mock('./axiom.js', () => ({ sendToAxiom: vi.fn(async () => {}) }))
const { sendToAxiom } = await import('./axiom.js')
const { createSyncShapeCollector, isSyncDiagnosedInstitution } = await import('./syncTransferDiagnostic.js')

const account = (account_id: string, type: string, subtype: string) => ({ account_id, type, subtype }) as unknown as AccountBase
const txn = (over: Partial<Transaction> & { pfc?: string | null }) =>
  ({
    transaction_id: 'txn-secret-id',
    account_id: 'acc-checking',
    amount: 1234.56,
    name: 'SECRET MERCHANT',
    date: '2026-11-03',
    pending: false,
    personal_finance_category: over.pfc === null ? null : { primary: 'X', detailed: over.pfc ?? 'GENERAL_MERCHANDISE_OTHER' },
    ...over,
  }) as unknown as Transaction

async function lastEvent() {
  const calls = vi.mocked(sendToAxiom).mock.calls
  return (calls[calls.length - 1][0] as Array<Record<string, unknown>>)[0]
}

describe('syncTransferDiagnostic', () => {
  afterEach(() => vi.clearAllMocks())
  vi.spyOn(console, 'warn').mockImplementation(() => {})

  it('diagnoses Schwab and Chase only', () => {
    expect(isSyncDiagnosedInstitution('Charles Schwab')).toBe(true)
    expect(isSyncDiagnosedInstitution('Chase')).toBe(true)
    expect(isSyncDiagnosedInstitution('Bank of America')).toBe(false)
  })

  it('records transfer-tagged rows and every brokerage row, and skips ordinary spending', async () => {
    const collector = createSyncShapeCollector()
    collector.addPage({
      accounts: [account('acc-checking', 'depository', 'checking'), account('acc-brokerage', 'investment', 'brokerage')],
      added: [
        txn({ pfc: 'TRANSFER_OUT_INVESTMENT_AND_RETIREMENT_FUNDS' }),
        txn({ account_id: 'acc-brokerage', amount: -1234.56, pfc: null }),
        txn({ pfc: 'FOOD_AND_DRINK_RESTAURANT' }),
      ],
      modified: [txn({ pfc: 'TRANSFER_OUT_INVESTMENT_AND_RETIREMENT_FUNDS', pending: true })],
      removed: [{}],
    })
    await collector.report({ userId: 'u1', itemId: 'item-1', institutionName: 'Chase', initialSync: false })

    const event = await lastEvent()
    expect(event).toMatchObject({
      diagnostic: 'sync-transfer-shapes',
      fetchErrorCode: 'none',
      initialSync: false,
      added: 3,
      modified: 1,
      removed: 1,
      accountShapes: { 'depository/checking': 1, 'investment/brokerage': 1 },
      transferShapes: {
        'added depository/checking pfc=TRANSFER_OUT_INVESTMENT_AND_RETIREMENT_FUNDS sign=out pending=false': 1,
        'added investment/brokerage pfc=none sign=in pending=false': 1,
        'modified depository/checking pfc=TRANSFER_OUT_INVESTMENT_AND_RETIREMENT_FUNDS sign=out pending=true': 1,
      },
    })
    expect(JSON.stringify(event)).not.toMatch(/1234|SECRET|txn-secret-id|acc-checking|acc-brokerage|2026-11-03/)
  })

  it('records a failed sync by Plaid error code', async () => {
    const collector = createSyncShapeCollector()
    await collector.report({
      userId: 'u1', itemId: 'item-1', institutionName: 'Charles Schwab', initialSync: true,
      fetchError: { errorCode: 'ITEM_LOGIN_REQUIRED', errorType: 'ITEM_ERROR' },
    })
    expect(await lastEvent()).toMatchObject({ fetchErrorCode: 'ITEM_LOGIN_REQUIRED', fetchErrorType: 'ITEM_ERROR', initialSync: true })
  })

  it('never throws', async () => {
    vi.mocked(sendToAxiom).mockRejectedValueOnce(new Error('axiom down'))
    const collector = createSyncShapeCollector()
    collector.addPage({ added: null as never, modified: [], removed: [] })
    await expect(collector.report({ userId: 'u', itemId: 'i', institutionName: 'Chase', initialSync: false })).resolves.toBeUndefined()
  })
})
