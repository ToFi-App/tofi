import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./axiom.js', () => ({ sendToAxiom: vi.fn(async () => {}) }))
const { sendToAxiom } = await import('./axiom.js')
const { investmentFetchAnomaly, reportInvestmentFetchAnomaly, reportPlaidItemError, emptyInvestmentFetchStats } = await import('./plaidItemEvents.js')

const item = { userId: 'u1', itemId: 'item-1', institutionName: 'Some Brokerage' }
const full = { startDate: '2024-12-01', endDate: '2026-12-01' }
const overlap = { startDate: '2026-11-01', endDate: '2026-12-01' }
const transferDropped = { type: 'transfer', subtype: 'transfer', rejectedBy: 'security', securityType: 'cash', sign: 'in' as const }
const sent = () => vi.mocked(sendToAxiom).mock.calls.flatMap((c) => c[0] as Array<Record<string, unknown>>)

describe('plaidItemEvents', () => {
  afterEach(() => vi.clearAllMocks())
  vi.spyOn(console, 'warn').mockImplementation(() => {})

  describe('investmentFetchAnomaly', () => {
    it('fires when every transfer-like row was dropped (the Schwab cash-security case)', () => {
      expect(investmentFetchAnomaly({ ...emptyInvestmentFetchStats(), fetched: 204, kept: 0, investmentAccounts: 3, droppedTransferLike: Array(7).fill(transferDropped) }, overlap)).toBe('all-transfers-dropped')
    })

    it('stays quiet when transfers are kept, even if a corporate action was dropped', () => {
      expect(investmentFetchAnomaly({ fetched: 204, kept: 7, investmentAccounts: 3, droppedTransferLike: [{ ...transferDropped, subtype: 'deposit', securityType: 'etf' }] }, full)).toBeNull()
    })

    it('stays quiet for a month of only trades and dividends', () => {
      expect(investmentFetchAnomaly({ fetched: 12, kept: 0, investmentAccounts: 1, droppedTransferLike: [] }, overlap)).toBeNull()
    })

    it('fires on two empty years for an item that holds investment accounts', () => {
      expect(investmentFetchAnomaly({ fetched: 0, kept: 0, investmentAccounts: 2, droppedTransferLike: [] }, full)).toBe('empty-full-history')
    })

    it('stays quiet for a bank-only item, and for an empty 30-day window', () => {
      expect(investmentFetchAnomaly({ fetched: 0, kept: 0, investmentAccounts: 0, droppedTransferLike: [] }, full)).toBeNull()
      expect(investmentFetchAnomaly({ fetched: 0, kept: 0, investmentAccounts: 2, droppedTransferLike: [] }, overlap)).toBeNull()
    })
  })

  it('sends nothing for a healthy fetch', async () => {
    await reportInvestmentFetchAnomaly({ ...item, stats: { fetched: 50, kept: 3, investmentAccounts: 1, droppedTransferLike: [] }, window: full })
    expect(sendToAxiom).not.toHaveBeenCalled()
  })

  it('sends an anomaly with grouped shapes and nothing identifying', async () => {
    await reportInvestmentFetchAnomaly({ ...item, stats: { fetched: 204, kept: 0, investmentAccounts: 3, droppedTransferLike: [transferDropped, transferDropped] }, window: overlap })
    const [event] = sent()
    expect(event).toMatchObject({
      diagnostic: 'investment-fetch-anomaly',
      reason: 'all-transfers-dropped',
      windowDays: 30,
      fetched: 204,
      kept: 0,
      droppedTransferLike: 2,
      droppedShapes: { 'transfer/transfer rejectedBy=security security=cash sign=in': 2 },
    })
  })

  it('reports a caught Plaid error by code and type only', async () => {
    const err = Object.assign(new Error('Request failed'), {
      response: { data: { error_type: 'ITEM_ERROR', error_code: 'ITEM_LOGIN_REQUIRED', error_message: 'the login details of this item have changed for SECRET BANK USER' } },
    })
    await reportPlaidItemError({ ...item, operation: 'transactions.sync', err })
    const [event] = sent()
    expect(event).toMatchObject({ diagnostic: 'plaid-item-error', operation: 'transactions.sync', errorCode: 'ITEM_LOGIN_REQUIRED', errorType: 'ITEM_ERROR' })
    expect(JSON.stringify(event)).not.toContain('SECRET')
  })

  it('labels a failure with no Plaid response', async () => {
    await reportPlaidItemError({ ...item, operation: 'accounts.list', err: new Error('socket hang up') })
    expect(sent()[0]).toMatchObject({ errorCode: 'non-plaid-error', errorType: 'none' })
  })

  it('never throws when the sink fails', async () => {
    vi.mocked(sendToAxiom).mockRejectedValueOnce(new Error('axiom down'))
    await expect(reportPlaidItemError({ ...item, operation: 'accounts.list', err: new Error('x') })).resolves.toBeUndefined()
  })
})
