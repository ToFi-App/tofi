import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./axiom.js', () => ({ sendToAxiom: vi.fn(async () => {}) }))
const { sendToAxiom } = await import('./axiom.js')
const { isDiagnosedInstitution, reportDroppedInvestmentRows } = await import('./droppedInvestmentRowsDiagnostic.js')

describe('reportDroppedInvestmentRows', () => {
  afterEach(() => vi.clearAllMocks())
  vi.spyOn(console, 'warn').mockImplementation(() => {})

  it('only diagnoses Schwab items', () => {
    expect(isDiagnosedInstitution('Charles Schwab')).toBe(true)
    expect(isDiagnosedInstitution('Schwab Bank')).toBe(true)
    expect(isDiagnosedInstitution('Chase')).toBe(false)
  })

  it('groups near misses by shape and sends counts', async () => {
    const shape = { type: 'cash', subtype: 'deposit', rejectedBy: 'security' as const, hasSecurity: true, hasQuantity: true, sign: 'in' as const }
    await reportDroppedInvestmentRows({
      userId: 'u1',
      itemId: 'item-1',
      institutionName: 'Charles Schwab',
      diagnostics: { fetched: 12, kept: 1, keptShapes: [{ subtype: 'deposit', sign: 'out' }], nearMisses: [shape, shape] },
    })

    const [event] = vi.mocked(sendToAxiom).mock.calls[0][0] as Array<Record<string, unknown>>
    expect(event).toMatchObject({
      diagnostic: 'dropped-investment-rows',
      userId: 'u1',
      itemId: 'item-1',
      fetched: 12,
      kept: 1,
      keptShapes: { 'deposit sign=out': 1 },
      nearMisses: 2,
      nearMissShapes: { 'cash/deposit rejectedBy=security security=true quantity=true sign=in': 2 },
    })
  })

  it('never throws', async () => {
    vi.mocked(sendToAxiom).mockRejectedValueOnce(new Error('axiom down'))
    await expect(
      reportDroppedInvestmentRows({ userId: 'u', itemId: 'i', institutionName: 'Schwab', diagnostics: { fetched: 0, kept: 0, keptShapes: [], nearMisses: [] } }),
    ).resolves.toBeUndefined()
  })
})
