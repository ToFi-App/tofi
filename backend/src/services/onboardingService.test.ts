import { beforeEach, describe, expect, it, vi } from 'vitest'

const categoryRepoMock = { createMany: vi.fn(), list: vi.fn() }
const subcategoryRepoMock = { createMany: vi.fn() }
const pfcMappingRepoMock = { createMany: vi.fn(), list: vi.fn() }
const vendorMappingRepoMock = { upsertMany: vi.fn() }

vi.mock('../repositories/categoryRepository.js', () => ({ categoryRepository: categoryRepoMock }))
vi.mock('../repositories/subcategoryRepository.js', () => ({ subcategoryRepository: subcategoryRepoMock }))
vi.mock('../repositories/plaidCategoryMappingRepository.js', () => ({ plaidCategoryMappingRepository: pfcMappingRepoMock }))
vi.mock('../repositories/vendorMappingRepository.js', () => ({ vendorMappingRepository: vendorMappingRepoMock }))

describe('onboardingService.seedCategories', () => {
  beforeEach(() => vi.clearAllMocks())

  it('writes every default category, subcategory and PFC mapping with one insert per table', async () => {
    categoryRepoMock.list.mockResolvedValue([])
    // Reversed: the insert promises no order, so ids have to be matched up by name.
    categoryRepoMock.createMany.mockImplementation(async (_jwt: string, _userId: string, inputs: { name: string }[]) =>
      inputs.map((input) => ({ id: `id of ${input.name}`, ...input })).reverse(),
    )

    const { onboardingService } = await import('./onboardingService.js')
    const { DEFAULT_PFC_MAPPING } = await import('../lib/plaid/pfc.js')
    const result = await onboardingService.seedCategories('jwt-1', 'user-1')

    expect(categoryRepoMock.createMany).toHaveBeenCalledTimes(1)
    expect(subcategoryRepoMock.createMany).toHaveBeenCalledTimes(1)
    expect(pfcMappingRepoMock.createMany).toHaveBeenCalledTimes(1)

    const categories = categoryRepoMock.createMany.mock.calls[0][2]
    expect(categories).toHaveLength(DEFAULT_PFC_MAPPING.length)
    expect(categories).toContainEqual({ name: 'Food & Drink', color: '#F97316', icon: 'food-and-drink', isDefault: true })

    const mappings = pfcMappingRepoMock.createMany.mock.calls[0][2]
    expect(mappings).toHaveLength(DEFAULT_PFC_MAPPING.flatMap((entry) => entry.detailedCodes).length)
    expect(mappings).toContainEqual({
      plaidPfcPrimary: 'FOOD_AND_DRINK',
      plaidPfcDetailed: 'FOOD_AND_DRINK_RESTAURANTS',
      categoryId: 'id of Food & Drink',
    })
    expect(subcategoryRepoMock.createMany.mock.calls[0][2]).toHaveLength(DEFAULT_PFC_MAPPING.flatMap((entry) => entry.subcategories).length)
    expect(result.categoryIdsByTofiName['Food & Drink']).toBe('id of Food & Drink')
  })

  // Seeding is re-entered whenever the onboarding gate sees no categories for the user, so
  // this early return is the only thing standing between a re-run and a duplicate set.
  it('creates nothing and maps the existing rows when the user already has categories', async () => {
    categoryRepoMock.list.mockResolvedValue([
      { id: 'cat-existing-1', name: 'Food & Drink', color: '#F97316', icon: '🍽' },
      { id: 'cat-existing-2', name: 'Transport', color: '#0EA5E9', icon: '🚗' },
    ])

    const { onboardingService } = await import('./onboardingService.js')
    const result = await onboardingService.seedCategories('jwt-1', 'user-1')

    expect(categoryRepoMock.createMany).not.toHaveBeenCalled()
    expect(subcategoryRepoMock.createMany).not.toHaveBeenCalled()
    expect(pfcMappingRepoMock.createMany).not.toHaveBeenCalled()
    expect(result.categoryIdsByTofiName).toEqual({
      'Food & Drink': 'cat-existing-1',
      Transport: 'cat-existing-2',
    })
  })
})

describe('onboardingService.generateVendorMappings', () => {
  beforeEach(() => vi.clearAllMocks())

  it('writes one plaid_auto vendor mapping per unique merchant, first match wins', async () => {
    pfcMappingRepoMock.list.mockResolvedValue([
      { id: 'm1', plaidPfcPrimary: 'FOOD_AND_DRINK', plaidPfcDetailed: 'FOOD_AND_DRINK_COFFEE', categoryId: 'cat-coffee' },
    ])

    const { onboardingService } = await import('./onboardingService.js')
    const result = await onboardingService.generateVendorMappings('jwt-1', 'user-1', [
      { merchant_name: 'Blue Bottle', personal_finance_category: { primary: 'FOOD_AND_DRINK', detailed: 'FOOD_AND_DRINK_COFFEE' } },
      { merchant_name: 'Blue Bottle', personal_finance_category: { primary: 'FOOD_AND_DRINK', detailed: 'FOOD_AND_DRINK_COFFEE' } },
    ])

    expect(vendorMappingRepoMock.upsertMany).toHaveBeenCalledTimes(1)
    expect(vendorMappingRepoMock.upsertMany).toHaveBeenCalledWith('jwt-1', 'user-1', [
      { vendorName: 'Blue Bottle', categoryId: 'cat-coffee', subcategoryId: null, source: 'plaid_auto' },
    ])
    expect(result).toEqual({ createdCount: 1 })
  })
})
