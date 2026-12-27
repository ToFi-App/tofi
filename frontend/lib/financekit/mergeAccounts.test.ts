import { describe, expect, it } from 'vitest'
import { FINANCEKIT_ITEM_ID, mergeFinanceKitIntoAccounts, plaidItemIdsFrom } from './mergeAccounts'
import { adaptAccount, type AdaptedAccount } from './adaptAccount'
import type { FinanceKitSyncResult } from './syncEngine'

const bankAccount = { account_id: 'plaid-1', name: 'Checking' }
const backend = {
  accounts: [bankAccount],
  itemErrors: [{ itemId: 'item-1', institutionName: 'Chase', message: 'ITEM_LOGIN_REQUIRED' }],
}

// Built through the real adapter rather than hand-written: a hand-written fixture would drift from
// what adaptAccount actually produces, which is the thing this merge has to carry.
const appleCard: AdaptedAccount = adaptAccount(
  {
    kind: 'liability',
    id: 'acc-card',
    displayName: 'Apple Card',
    accountDescription: null,
    institutionName: 'Apple Card',
    currencyCode: 'USD',
    creditLimit: 5000,
    balance: 313.29,
  },
  undefined,
)

const authorized: FinanceKitSyncResult = { status: 'authorized', accounts: [appleCard] }

describe('mergeFinanceKitIntoAccounts', () => {
  it('appends authorized FinanceKit accounts after the backend ones', () => {
    const result = mergeFinanceKitIntoAccounts(backend, authorized)
    expect(result.accounts).toEqual([bankAccount, appleCard])
  })

  it('keeps the banks that failed to load', () => {
    expect(mergeFinanceKitIntoAccounts(backend, authorized).itemErrors).toEqual(backend.itemErrors)
  })

  it.each(['denied', 'restricted', 'notDetermined', 'unavailable'] as const)(
    'adds no accounts and reports no error when access is %s, since that can be a choice',
    (status) => {
      const result = mergeFinanceKitIntoAccounts(backend, { status, accounts: [] })
      expect(result.accounts).toEqual([bankAccount])
      expect(result.itemErrors).toEqual(backend.itemErrors)
    },
  )

  it('passes the backend through untouched before the first sync has run', () => {
    const result = mergeFinanceKitIntoAccounts(backend, null)
    expect(result.accounts).toEqual([bankAccount])
    expect(result.itemErrors).toEqual(backend.itemErrors)
  })
})

describe('plaidItemIdsFrom', () => {
  it('excludes the synthetic FinanceKit itemId, which no Plaid call may ever receive', () => {
    const accounts = [
      { itemId: 'item-1' },
      { itemId: FINANCEKIT_ITEM_ID },
      { itemId: 'item-2' },
    ]
    expect(plaidItemIdsFrom(accounts)).toEqual(['item-1', 'item-2'])
  })

  it('de-duplicates itemIds shared by several accounts', () => {
    expect(plaidItemIdsFrom([{ itemId: 'item-1' }, { itemId: 'item-1' }])).toEqual(['item-1'])
  })

  it('returns nothing when the only accounts are FinanceKit ones', () => {
    expect(plaidItemIdsFrom([{ itemId: FINANCEKIT_ITEM_ID }])).toEqual([])
  })
})
