import { DEFAULT_PFC_MAPPING } from '../lib/plaid/pfc.js'
import { categoryRepository } from '../repositories/categoryRepository.js'
import { subcategoryRepository } from '../repositories/subcategoryRepository.js'
import { plaidCategoryMappingRepository } from '../repositories/plaidCategoryMappingRepository.js'
import { vendorMappingRepository } from '../repositories/vendorMappingRepository.js'
import { categorizationService } from './categorizationService.js'

interface PlaidTransactionLike {
  merchant_name: string | null
  personal_finance_category: { primary: string; detailed: string }
}

export const onboardingService = {
  async seedCategories(jwt: string, userId: string): Promise<{ categoryIdsByTofiName: Record<string, string> }> {
    const existing = await categoryRepository.list(jwt)
    if (existing.length > 0) {
      const categoryIdsByTofiName: Record<string, string> = {}
      for (const cat of existing) {
        categoryIdsByTofiName[cat.name] = cat.id
      }
      return { categoryIdsByTofiName }
    }

    // One statement per table, not one per row: the defaults come to well over a hundred rows, and a
    // round trip each made this the slowest step of onboarding.
    const created = await categoryRepository.createMany(
      jwt,
      userId,
      DEFAULT_PFC_MAPPING.map((entry) => ({ name: entry.tofiCategory, color: entry.color, icon: entry.icon, isDefault: true })),
    )
    const categoryIdsByTofiName = Object.fromEntries(created.map((category) => [category.name, category.id]))

    await Promise.all([
      subcategoryRepository.createMany(
        jwt,
        userId,
        DEFAULT_PFC_MAPPING.flatMap((entry) =>
          entry.subcategories.map((name) => ({ categoryId: categoryIdsByTofiName[entry.tofiCategory], name })),
        ),
      ),
      plaidCategoryMappingRepository.createMany(
        jwt,
        userId,
        DEFAULT_PFC_MAPPING.flatMap((entry) =>
          entry.detailedCodes.map((plaidPfcDetailed) => ({
            plaidPfcPrimary: entry.primary,
            plaidPfcDetailed,
            categoryId: categoryIdsByTofiName[entry.tofiCategory],
          })),
        ),
      ),
    ])

    return { categoryIdsByTofiName }
  },

  async generateVendorMappings(
    jwt: string,
    userId: string,
    transactions: PlaidTransactionLike[],
  ): Promise<{ createdCount: number }> {
    const mappings = await plaidCategoryMappingRepository.list(jwt)
    const categoryIdByVendor = new Map<string, string>()

    for (const transaction of transactions) {
      const vendorName = transaction.merchant_name
      if (!vendorName || categoryIdByVendor.has(vendorName)) continue

      const resolved = categorizationService.resolveCategory(mappings, transaction.personal_finance_category)
      if (resolved) categoryIdByVendor.set(vendorName, resolved.categoryId)
    }

    await vendorMappingRepository.upsertMany(
      jwt,
      userId,
      [...categoryIdByVendor].map(([vendorName, categoryId]) => ({
        vendorName,
        categoryId,
        subcategoryId: null,
        source: 'plaid_auto' as const,
      })),
    )

    return { createdCount: categoryIdByVendor.size }
  },
}
