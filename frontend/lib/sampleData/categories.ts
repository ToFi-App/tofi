import type { Category, PlaidCategoryMapping, Subcategory, VendorMapping } from '@/types/domain'
import { demoId } from './ids'
import { MERCHANTS } from './merchants'

/**
 * The categories every new account is seeded with. Copied from the backend's DEFAULT_PFC_MAPPING,
 * which Metro can't reach; data.test.ts fails when the two drift apart.
 */
export const SEEDED: Array<[name: string, primary: string, color: string, icon: string, subcategories: string[]]> = [
  ['Food & Drink', 'FOOD_AND_DRINK', '#F97316', 'food-and-drink', ['Restaurants', 'Groceries', 'Coffee', 'Bars']],
  ['Transport', 'TRANSPORTATION', '#3B82F6', 'transport', ['Rideshare', 'Gas', 'Transit', 'Parking']],
  ['Travel', 'TRAVEL', '#8B5CF6', 'travel', ['Flights', 'Hotels', 'Vacation']],
  ['Entertainment', 'ENTERTAINMENT', '#EC4899', 'entertainment', ['Streaming', 'Events', 'Games']],
  ['Shopping', 'GENERAL_MERCHANDISE', '#EAB308', 'shopping', ['Clothing', 'Electronics', 'Amazon']],
  ['Bills & Utilities', 'RENT_AND_UTILITIES', '#6B7280', 'bills-and-utilities', ['Rent', 'Electric', 'Internet', 'Phone']],
  ['Health', 'MEDICAL', '#10B981', 'health', ['Doctor', 'Pharmacy', 'Dental']],
  ['Personal Care', 'PERSONAL_CARE', '#F43F5E', 'personal-care', ['Hair', 'Gym']],
  ['Home', 'HOME_IMPROVEMENT', '#84CC16', 'home', ['Furniture', 'Repairs']],
  ['Services', 'GENERAL_SERVICES', '#06B6D4', 'services', ['Subscriptions', 'Insurance']],
  ['Income', 'INCOME', '#34D399', 'income', ['Paycheck', 'Interest']],
  ['Transfers In', 'TRANSFER_IN', '#2DD4BF', 'transfer-in', ['Zelle', 'Venmo']],
  ['Transfers Out', 'TRANSFER_OUT', '#9CA3AF', 'transfer-out', ['Zelle', 'Venmo']],
  ['Payments', 'LOAN_PAYMENTS', '#F87171', 'payments', ['Student Loans', 'Credit Card']],
  ['Loans Received', 'LOAN_DISBURSEMENTS', '#FBBF24', 'loan-received', ['Student', 'Auto', 'Personal']],
  ['Fees', 'BANK_FEES', '#6B7280', 'fee', []],
  ['Other', 'GOVERNMENT_AND_NON_PROFIT', '#71717A', 'other', []],
]

/** Names a real company, so it never shows in a screenshot. */
const HIDDEN_SUBCATEGORIES = new Set(['Amazon', 'Zelle', 'Venmo'])

export function createCategories() {
  const categories: Category[] = SEEDED.map(([name, , color, icon], i) => ({
    id: demoId(1, i + 1),
    name,
    color,
    icon,
    isDefault: true,
  }))
  const idOf = (name: string) => categories.find((c) => c.name === name)!.id

  const subcategories: Subcategory[] = SEEDED.flatMap(([name, , , , subs]) =>
    subs.filter((sub) => !HIDDEN_SUBCATEGORIES.has(sub)).map((sub) => ({ categoryId: idOf(name), name: sub })),
  ).map((sub, i) => ({ id: demoId(2, i + 1), ...sub }))

  // One row per primary is all the feed's lookup needs.
  const plaidCategoryMappings: PlaidCategoryMapping[] = SEEDED.map(([name, primary], i) => ({
    id: demoId(3, i + 1),
    plaidPfcPrimary: primary,
    plaidPfcDetailed: null,
    categoryId: idOf(name),
  }))

  const vendorMappings: VendorMapping[] = Object.values(MERCHANTS).map((merchant, i) => {
    const categoryId = idOf(SEEDED.find(([, primary]) => merchant.pfc.startsWith(primary))![0])
    const sub = subcategories.find((s) => s.categoryId === categoryId && s.name === merchant.subcategory)
    return { id: demoId(4, i + 1), vendorName: merchant.name, categoryId, subcategoryId: sub?.id ?? null, source: 'plaid_auto' }
  })

  return { categories, subcategories, plaidCategoryMappings, vendorMappings, idOf }
}
