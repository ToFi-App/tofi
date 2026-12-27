import { beforeEach, describe, expect, it, vi } from 'vitest'

const range = vi.fn()
const insert = vi.fn()
const upsert = vi.fn()
const client = { from: vi.fn(() => ({ select: () => ({ order: () => ({ range }) }), insert, upsert })) }
vi.mock('../lib/supabase/scopedClient.js', () => ({ getScopedClient: vi.fn(() => client) }))

const mapping = (vendorName: string) => ({ vendorName, categoryId: 'cat-1', subcategoryId: null, source: 'plaid_auto' as const })

describe('vendorMappingRepository.upsertMany', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    insert.mockResolvedValue({ error: null })
    upsert.mockResolvedValue({ error: null })
  })

  it('inserts new vendors and updates known ones, one write each', async () => {
    range.mockResolvedValue({ data: [{ id: 'v1', vendor_name: 'Blue Bottle' }], error: null })
    const { vendorMappingRepository } = await import('./vendorMappingRepository.js')

    await vendorMappingRepository.upsertMany('jwt-1', 'user-1', [mapping('Blue Bottle'), mapping('Shell'), mapping('Target')])

    expect(insert).toHaveBeenCalledTimes(1)
    expect(insert.mock.calls[0][0].map((row: { vendor_name: string }) => row.vendor_name)).toEqual(['Shell', 'Target'])
    expect(upsert).toHaveBeenCalledTimes(1)
    expect(upsert).toHaveBeenCalledWith(
      [{ id: 'v1', user_id: 'user-1', vendor_name: 'Blue Bottle', category_id: 'cat-1', subcategory_id: null, source: 'plaid_auto' }],
      { onConflict: 'id' },
    )
  })

  it('reads past the first page, so a vendor on the second is updated rather than duplicated', async () => {
    range
      .mockResolvedValueOnce({ data: Array.from({ length: 1000 }, (_, i) => ({ id: `v${i}`, vendor_name: `Vendor ${i}` })), error: null })
      .mockResolvedValueOnce({ data: [{ id: 'late', vendor_name: 'Shell' }], error: null })
    const { vendorMappingRepository } = await import('./vendorMappingRepository.js')

    await vendorMappingRepository.upsertMany('jwt-1', 'user-1', [mapping('Shell')])

    expect(insert).not.toHaveBeenCalled()
    expect(upsert.mock.calls[0][0][0].id).toBe('late')
  })
})
