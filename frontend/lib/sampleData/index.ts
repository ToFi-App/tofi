import type {
  Account, Budget, Institution, ManualTransaction, TransactionGroup, TransactionGroupMember, TransactionOverride, TransferDismissal,
} from '@/types/domain'
import { SAMPLE_TODAY } from './today'
import { createCategories } from './categories'
import { dayIn } from './dates'
import { BROKERAGE, CARD, CHECKING, MARLOWE, NORTHLIGHT, ROTH, SAVINGS, TIDEWELL, demoId } from './ids'
import { createInvestments } from './investments'
import { demoLogos } from './logos'
import { cents } from './random'
import { createSpending } from './spending'

const BANKS = {
  [TIDEWELL]: { name: 'Tidewell Bank', logo: demoLogos.tidewell },
  [MARLOWE]: { name: 'Marlowe Card', logo: demoLogos.marlowe },
  [NORTHLIGHT]: { name: 'Northlight Invest', logo: demoLogos.northlight },
}

// No bills: rent lands on the 1st, which would put every month over its pace from the start.
const MONTHLY_BUDGETS: Record<string, number> = {
  'Food & Drink': 750,
  Shopping: 220,
  Transport: 180,
  Entertainment: 100,
}

/** Everything the demo's one made-up person has: the rows the in-memory server starts from. */
export function createSampleData() {
  const { idOf, ...categoryRows } = createCategories()
  const { transactions, transfers, tagged, balance } = createSpending()
  const investments = createInvestments()

  const account = (
    itemId: keyof typeof BANKS,
    id: string,
    name: string,
    mask: string,
    type: string,
    subtype: string,
    current: number,
    limit: number | null = null,
  ) =>
    ({
      account_id: id,
      itemId,
      institutionName: BANKS[itemId].name,
      institutionLogo: BANKS[itemId].logo,
      connectedAt: null,
      connectionKind: null,
      name,
      official_name: null,
      mask,
      type,
      subtype,
      balances: {
        current: cents(current),
        available: limit === null ? cents(current) : cents(limit - current),
        limit,
        iso_currency_code: 'USD',
        unofficial_currency_code: null,
      },
    }) as Account

  const accounts: Account[] = [
    account(TIDEWELL, CHECKING, 'Everyday Checking', '4821', 'depository', 'checking', balance[CHECKING]),
    account(TIDEWELL, SAVINGS, 'High-Yield Savings', '7730', 'depository', 'savings', balance[SAVINGS]),
    account(MARLOWE, CARD, 'Marlowe Rewards', '1096', 'credit', 'credit card', balance[CARD], 9000),
    account(NORTHLIGHT, BROKERAGE, 'Individual Brokerage', '5518', 'investment', 'brokerage', investments.balance[BROKERAGE]),
    account(NORTHLIGHT, ROTH, 'Roth IRA', '5542', 'investment', 'roth', investments.balance[ROTH]),
  ]

  const institutions = Object.entries(BANKS).map(([itemId, bank], i) => ({
    id: demoId(6, i + 1),
    itemId,
    institutionId: itemId.replace('item', 'institution'),
    institutionName: bank.name,
    disabled: false,
    usesTofiKey: false,
    kind: null,
  })) as Institution[]

  const groups: TransactionGroup[] = [
    { id: demoId(7, 1), name: 'Portland Weekend', color: '#8B5CF6', icon: '🌲', resolvedAt: null, createdAt: `${dayIn(1, 14)}T18:00:00Z` },
    { id: demoId(7, 2), name: 'Living Room', color: '#84CC16', icon: '🛋️', resolvedAt: null, createdAt: `${dayIn(0, 3)}T18:00:00Z` },
    { id: demoId(7, 3), name: 'Nina’s Birthday', color: '#EC4899', icon: '🎂', resolvedAt: `${dayIn(2, 15)}T18:00:00Z`, createdAt: `${dayIn(2, 11)}T18:00:00Z` },
  ]
  const members: TransactionGroupMember[] = (['trip', 'livingRoom', 'birthday'] as const)
    .flatMap((tag, i) => tagged[tag].map((id) => ({ groupId: groups[i].id, plaidTransactionId: id, manualTransactionId: null })))
    .map((member, i) => ({ id: demoId(8, i + 1), ...member }))

  const manualTransactions: ManualTransaction[] = [
    { id: demoId(9, 1), amount: '18.00', type: 'expense', categoryId: idOf('Food & Drink'), subcategoryId: null, date: dayIn(0, 14), note: 'Farmers market' },
    { id: demoId(9, 2), amount: '40.00', type: 'income', categoryId: idOf('Income'), subcategoryId: null, date: dayIn(0, 11), note: 'Sold old desk lamp' },
  ]

  const budgets: Budget[] = Object.entries(MONTHLY_BUDGETS).map(([name, amount], i) => ({
    id: demoId(10, i + 1),
    categoryId: idOf(name),
    amount: amount.toFixed(2),
    period: 'monthly',
    effectiveMonth: dayIn(5, 1),
    alertThreshold: 80,
  }))

  return {
    ...categoryRows,
    accounts,
    institutions,
    transactions,
    transfers,
    groups,
    members,
    manualTransactions,
    budgets,
    investments,
    transactionOverrides: [] as TransactionOverride[],
    transferDismissals: [] as TransferDismissal[],
    accountOrders: [] as Array<{ accountId: string; position: number }>,
    syncedAt: `${SAMPLE_TODAY}T07:30:00Z`,
  }
}

export type SampleData = ReturnType<typeof createSampleData>
