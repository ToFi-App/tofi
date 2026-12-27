import { useEffect } from 'react'
import { Alert, AppState } from 'react-native'
import { api } from '@/lib/api/client'
import { writeOptimistically, type CachedList } from '@/lib/api/optimistic'
import { reportError } from '@/lib/observability/log'
import {
  budgetOutbox,
  categoryOutbox,
  forgetCategory,
  forgetGroup,
  groupOutbox,
  manualOutbox,
  memberOutbox,
  outboxes,
  overrideOutbox,
  vendorOutbox,
} from '@/lib/outbox/outbox'
import { withRow } from '@/lib/outbox/outboxStore'
import type { Budget, RouterOutputs, TransactionGroup, TransactionGroupMember, TransactionOverride, VendorMapping } from '@/types/domain'
import { haptics } from '@/lib/ui/haptics'

/** How often to try again while something is waiting and the app is open. */
const RETRY_MS = 20_000

/**
 * Puts what the server answered into the cached list. Through writeOptimistically, though the answer is
 * already in: a plain setData would be undone by any other write to the list still in flight.
 */
function listUpdates<T>(name: string, list: CachedList<T[]>, keyOf: (row: T) => string) {
  const change = (apply: (rows: T[]) => T[]) => void writeOptimistically(name, list, { apply, request: async () => {} })
  return {
    onSaved: (row: T) => change((rows) => withRow(rows, row, keyOf)),
    onDeleted: (row: T) => change((rows) => rows.filter((other) => keyOf(other) !== keyOf(row))),
  }
}

function sayRefused(title: string, error: Error, outcome?: string) {
  reportError('outbox-refused', error)
  haptics.error()
  Alert.alert(title, [error.message, outcome].filter(Boolean).join('\n\n'))
}

const neverDeleted = async () => {
  throw new Error('The app has no way to delete these.')
}

/**
 * Sends the changes made while offline: when the app opens, when it comes back to the front (as it
 * does when Control Center closes after turning airplane mode off), and every so often in between.
 * Trying is the test for a connection; asking iOS directly would need a native module.
 */
export function useOutboxSync(userId: string): void {
  const utils = api.useUtils()

  useEffect(() => {
    categoryOutbox.open(userId, {
      create: (input) => utils.client.categories.create.mutate(input),
      update: (input) => utils.client.categories.update.mutate(input),
      delete: ({ id }) => utils.client.categories.delete.mutate({ id }),
      ...listUpdates('categories', utils.categories.list, categoryOutbox.keyOf),
      onDeleted: (row) => {
        listUpdates('categories', utils.categories.list, categoryOutbox.keyOf).onDeleted(row)
        // The database cleared the category from these or deleted them with it (see `categories` in
        // the backend's schema.ts), and most of them are otherwise reused for an hour.
        void utils.transactionOverrides.list.invalidate()
        void utils.manualTransactions.list.invalidate()
        void utils.subcategories.list.invalidate()
        void utils.plaidCategoryMappings.list.invalidate()
        void utils.vendorMappings.list.invalidate()
        void utils.budgets.list.invalidate()
      },
      onRefused: (error, entry) => {
        const { id, name } = entry.input
        if (!entry.isSaved && !entry.deleted) forgetCategory(id)
        sayRefused(entry.deleted ? `Couldn't delete "${name}"` : `Couldn't save "${name}"`, error)
      },
    })

    // Groups and members come from one query, so both are changed inside it.
    type GroupData = RouterOutputs['transactionGroups']['list']
    const changeGroups = (apply: (data: GroupData) => GroupData) =>
      void writeOptimistically('transactionGroups', utils.transactionGroups.list, { apply, request: async () => {} })
    const updateGroup = ({ id, name, color, icon, resolvedAt }: TransactionGroup) =>
      utils.client.transactionGroups.update.mutate({ id, name, color, icon, resolvedAt })
    groupOutbox.open(userId, {
      create: async (input) => {
        const saved = await utils.client.transactionGroups.create.mutate(input)
        return input.resolvedAt ? updateGroup(input) : saved
      },
      update: updateGroup,
      delete: ({ id }) => utils.client.transactionGroups.delete.mutate({ id }),
      onSaved: (row) => changeGroups((data) => ({ ...data, groups: withRow(data.groups, row, groupOutbox.keyOf) })),
      onDeleted: ({ id }) =>
        changeGroups((data) => ({ groups: data.groups.filter((g) => g.id !== id), members: data.members.filter((m) => m.groupId !== id) })),
      onRefused: (error, entry) => {
        const { id, name } = entry.input
        if (!entry.isSaved && !entry.deleted) forgetGroup(id)
        sayRefused(entry.deleted ? `Couldn't delete "${name}"` : `Couldn't save "${name}"`, error)
      },
    })

    const setGroup = ({ plaidTransactionId, manualTransactionId }: TransactionGroupMember, groupId: string | null) =>
      utils.client.transactionGroups.setGroup.mutate({ groupId, member: { plaidTransactionId, manualTransactionId } })
    const joinGroup = async (input: TransactionGroupMember) => (await setGroup(input, input.groupId)) ?? input
    memberOutbox.open(userId, {
      create: joinGroup,
      update: joinGroup,
      delete: (input) => setGroup(input, null),
      onSaved: (row) => changeGroups((data) => ({ ...data, members: withRow(data.members, row, memberOutbox.keyOf) })),
      onDeleted: (row) =>
        changeGroups((data) => ({ ...data, members: data.members.filter((m) => memberOutbox.keyOf(m) !== memberOutbox.keyOf(row)) })),
      onRefused: (error) => sayRefused("Couldn't change a transaction's group", error, "It's back to how it was."),
    })

    const setBudget = ({ categoryId, effectiveMonth, amount, alertThreshold }: Budget) =>
      utils.client.budgets.set.mutate({ categoryId, effectiveMonth, amount, alertThreshold })
    budgetOutbox.open(userId, {
      create: setBudget,
      update: setBudget,
      delete: neverDeleted,
      ...listUpdates('budgets', utils.budgets.list, budgetOutbox.keyOf),
      onRefused: (error) => sayRefused("Couldn't save a budget", error, "It's back to how it was."),
    })

    manualOutbox.open(userId, {
      create: (input) => utils.client.manualTransactions.create.mutate(input),
      update: (input) => utils.client.manualTransactions.update.mutate(input),
      delete: ({ id }) => utils.client.manualTransactions.delete.mutate({ id }),
      ...listUpdates('manualTransactions', utils.manualTransactions.list, manualOutbox.keyOf),
      onRefused: (error, entry) => {
        if (entry.deleted) sayRefused("Couldn't delete a transaction", error, "It's back in your list.")
        else if (entry.isSaved) sayRefused("Couldn't change a transaction", error, "It's back to how it was.")
        else sayRefused("Couldn't save a transaction", error, 'It\'s still on this phone, marked "Not saved". Tap it to change or delete it.')
      },
    })

    const upsertOverride = ({ id: _, ...input }: TransactionOverride) => utils.client.transactionOverrides.upsert.mutate(input)
    overrideOutbox.open(userId, {
      create: upsertOverride,
      update: upsertOverride,
      delete: neverDeleted,
      ...listUpdates('transactionOverrides', utils.transactionOverrides.list, overrideOutbox.keyOf),
      onRefused: (error) => sayRefused("Couldn't change a transaction", error, "It's back to how it was."),
    })

    const upsertVendor = ({ vendorName, categoryId, subcategoryId }: VendorMapping) =>
      utils.client.vendorMappings.upsert.mutate({ vendorName, categoryId, subcategoryId })
    vendorOutbox.open(userId, {
      create: upsertVendor,
      update: upsertVendor,
      delete: neverDeleted,
      ...listUpdates('vendorMappings', utils.vendorMappings.list, vendorOutbox.keyOf),
      onRefused: (error, { input }) =>
        sayRefused("Couldn't save a category", error, `Transactions from ${input.vendorName} keep the category they had.`),
    })
    void outboxes.flush()

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void outboxes.flush()
    })
    const timer = setInterval(() => {
      if (AppState.currentState === 'active' && outboxes.hasUnsaved()) void outboxes.flush()
    }, RETRY_MS)
    return () => {
      subscription.remove()
      clearInterval(timer)
    }
  }, [userId, utils])
}
