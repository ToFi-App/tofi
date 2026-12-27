import { memberItemId } from '@/lib/groups/groups'
import { openStore } from '@/lib/storage/openStore'
import type {
  Budget,
  Category,
  ManualTransaction,
  TransactionGroup,
  TransactionGroupMember,
  TransactionOverride,
  VendorMapping,
} from '@/types/domain'
import { createOutbox, sendInOrder } from './outboxStore'

/**
 * The app's queues of unsaved changes, one for each kind of row. Their own store, because the transaction
 * cache is wiped whenever the session drops and these must not be. Separate from outboxStore.ts so that
 * file's tests don't need MMKV.
 */
const store = openStore('ledge-outbox')

export const categoryOutbox = createOutbox<Category>(store, { storageKey: 'categories', keyOf: (row) => row.id })
export const groupOutbox = createOutbox<TransactionGroup>(store, { storageKey: 'groups', keyOf: (row) => row.id })

const usesNewCategory = (row: { categoryId: string | null }) => row.categoryId !== null && categoryOutbox.isNew(row.categoryId)

/** Transactions the user typed in. */
export const manualOutbox = createOutbox<ManualTransaction>(store, {
  storageKey: 'queue',
  keyOf: (row) => row.id,
  waitsFor: usesNewCategory,
  // Typed in by hand, so never thrown away.
  keepsRefused: true,
})
/** Categories and notes the user gave to bank transactions. */
export const overrideOutbox = createOutbox<TransactionOverride>(store, {
  storageKey: 'overrides',
  keyOf: (row) => row.plaidTransactionId,
  waitsFor: usesNewCategory,
})
/** "Always use this category for this merchant". */
export const vendorOutbox = createOutbox<VendorMapping>(store, {
  storageKey: 'vendorMappings',
  keyOf: (row) => row.vendorName,
  waitsFor: usesNewCategory,
})
export const budgetOutbox = createOutbox<Budget>(store, {
  storageKey: 'budgets',
  keyOf: (row) => `${row.categoryId} ${row.effectiveMonth}`,
  waitsFor: usesNewCategory,
})
/** Which group each transaction is in. By transaction, since it can only be in one. */
export const memberOutbox = createOutbox<TransactionGroupMember>(store, {
  storageKey: 'groupMembers',
  keyOf: memberItemId,
  waitsFor: (row) => groupOutbox.isNew(row.groupId) || (row.manualTransactionId !== null && manualOutbox.isNew(row.manualTransactionId)),
})

const tiers = [[categoryOutbox, groupOutbox], [manualOutbox, overrideOutbox, vendorOutbox, budgetOutbox], [memberOutbox]]
const all = [categoryOutbox, groupOutbox, manualOutbox, overrideOutbox, vendorOutbox, budgetOutbox, memberOutbox]

export const outboxes = {
  hasUnsaved: () => all.some((outbox) => outbox.getSnapshot().length > 0),
  flush: sendInOrder(tiers),
  /** See close() and clear() in outboxStore. */
  close: () => all.forEach((outbox) => outbox.close()),
  clear: () => all.forEach((outbox) => outbox.clear()),
}

/**
 * What the database does to other rows when one goes, done to the ones still in the queue. Left as they
 * were, they would name something that doesn't exist and be refused.
 */
export function forgetCategory(categoryId: string): void {
  for (const { input, deleted } of manualOutbox.getSnapshot()) {
    if (!deleted && input.categoryId === categoryId) manualOutbox.save({ ...input, categoryId: null, subcategoryId: null })
  }
  for (const { input } of overrideOutbox.getSnapshot()) {
    if (input.categoryId === categoryId) overrideOutbox.save({ ...input, categoryId: null, subcategoryId: null })
  }
  vendorOutbox.discard((row) => row.categoryId === categoryId)
  budgetOutbox.discard((row) => row.categoryId === categoryId)
}
export const forgetGroup = (groupId: string) => memberOutbox.discard((row) => row.groupId === groupId)
export const forgetManualTransaction = (id: string) => memberOutbox.discard((row) => row.manualTransactionId === id)
