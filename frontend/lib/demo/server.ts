import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server'
import type { AppRouter } from '@/types/backend'
import type { SampleData } from '@/lib/sampleData'
import { demoId } from '@/lib/sampleData/ids'

type Inputs = inferRouterInputs<AppRouter>
type Outputs = inferRouterOutputs<AppRouter>
/** tRPC infers `never` for a procedure that returns nothing. */
type Answer<T> = [T] extends [never] ? void : T

/** Typed against the backend's router, so an answer that no longer matches it fails to compile. */
type Procedures = {
  [R in keyof Inputs]?: {
    [P in keyof Inputs[R]]?: (input: Inputs[R][P]) => P extends keyof Outputs[R] ? Answer<Outputs[R][P]> : never
  }
}

/** The same procedures with their types let go, for looking one up by the path of a call. */
export type DemoServer = Record<string, Record<string, (input: any) => unknown> | undefined>

/** What a feature that needs the real service says instead. */
function unavailable(what: string): never {
  throw new Error(`${what} is off in demo mode.`)
}

/**
 * The backend, held in memory over the sample data. Edits work and last until the app restarts, so
 * every launch starts from the same rows. Checks the real backend makes on its input are left out.
 */
export function createDemoServer(data: SampleData): DemoServer {
  let lastId = 0
  const newId = () => demoId(99, ++lastId)

  function find<T extends { id: string }>(rows: T[], id: string): T {
    const row = rows.find((r) => r.id === id)
    if (!row) throw new Error('Not found.')
    return row
  }
  function insert<T extends { id: string }>(rows: T[], row: Omit<T, 'id'>): T {
    const created = { id: newId(), ...row } as T
    rows.push(created)
    return created
  }
  /** Fields left out of a patch, or sent as undefined, stay as they were. */
  function patch<T extends { id: string }>(rows: T[], { id, ...changes }: { id: string } & Partial<T>): T {
    const set = Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined))
    return Object.assign(find(rows, id), set)
  }
  function remove<T>(rows: T[], matches: (row: T) => boolean): void {
    for (let i = rows.length - 1; i >= 0; i--) if (matches(rows[i])) rows.splice(i, 1)
  }

  /** The institutions still connected: a disconnected one keeps its row but shows nowhere. */
  const connected = () => data.institutions.filter((i) => !i.disabled).map((i) => i.itemId)
  const setDisabled = (itemId: string, disabled: boolean) => {
    for (const institution of data.institutions) if (institution.itemId === itemId) institution.disabled = disabled
  }

  /** On their own keys, so the demo never offers a plan. */
  const demoPlan: Outputs['plan']['get'] = {
    ownKeys: true,
    plan: null,
    connections: { bank: { used: 0, limit: null }, brokerage: { used: 0, limit: null } },
  }

  const procedures: Procedures = {
    plaidCredentials: {
      get: () => ({ clientId: 'demo', environment: 'production', hasSecret: true }),
      capabilities: () => ({ allowedEnvironments: ['production'] }),
      test: () => ({ ok: true }),
      save: () => ({ ok: true }),
    },
    plan: {
      get: () => demoPlan,
      refresh: () => demoPlan,
    },
    plaidLink: {
      createLinkToken: () => unavailable('Connecting a bank'),
      createUpdateToken: () => unavailable('Reconnecting a bank'),
      exchangeToken: () => unavailable('Connecting a bank'),
    },
    account: { delete: () => unavailable('Deleting an account') },
    notifications: { registerPushToken: () => undefined, unregisterPushToken: () => undefined },
    onboarding: {
      seedCategories: () => ({ categoryIdsByTofiName: Object.fromEntries(data.categories.map((c) => [c.name, c.id])) }),
      generateVendorMappings: () => ({ createdCount: 0 }),
    },

    accounts: {
      list: (input) => {
        const items = new Set(connected())
        const accounts = data.accounts.filter((a) => items.has(a.itemId))
        if (!input?.logosByItem) return { accounts, itemErrors: [] }
        return {
          accounts: accounts.map((a) => ({ ...a, institutionLogo: null })),
          itemErrors: [],
          institutionLogos: Object.fromEntries(accounts.flatMap((a) => (a.institutionLogo ? [[a.itemId, a.institutionLogo]] : []))),
        }
      },
      listInstitutions: () => data.institutions,
      disconnectInstitution: ({ itemId }) => setDisabled(itemId, true),
      reconnectInstitution: ({ itemId }) => setDisabled(itemId, false),
      removeInstitution: ({ itemId }) => {
        remove(data.institutions, (i) => i.itemId === itemId)
        remove(data.accounts, (a) => a.itemId === itemId)
      },
    },
    accountOrders: {
      list: () => data.accountOrders,
      setOrder: ({ accountIds }) => {
        remove(data.accountOrders, (o) => accountIds.includes(o.accountId))
        data.accountOrders.push(...accountIds.map((accountId, position) => ({ accountId, position })))
      },
    },

    transactions: {
      // Everything at once for an item with no cursor, then nothing new.
      sync: ({ cursors }) => {
        const items = connected()
        const fresh = new Set(data.accounts.filter((a) => items.includes(a.itemId) && !cursors[a.itemId]).map((a) => a.account_id))
        return {
          added: data.transactions.filter((t) => fresh.has(t.account_id)),
          modified: [],
          removed: [],
          cursors: Object.fromEntries(items.map((itemId) => [itemId, 'demo'])),
          hasMore: {},
          rateLimited: {},
          itemErrors: [],
        }
      },
      migrateIds: () => undefined,
    },
    transactionOverrides: {
      list: () => data.transactionOverrides,
      upsert: (input) => {
        remove(data.transactionOverrides, (o) => o.plaidTransactionId === input.plaidTransactionId)
        return insert(data.transactionOverrides, input)
      },
      delete: ({ id }) => remove(data.transactionOverrides, (o) => o.id === id),
    },
    manualTransactions: {
      list: () => [...data.manualTransactions].sort((a, b) => b.date.localeCompare(a.date)),
      create: (input) => insert(data.manualTransactions, input),
      update: (input) => patch(data.manualTransactions, input),
      delete: ({ id }) => {
        remove(data.manualTransactions, (t) => t.id === id)
        remove(data.members, (m) => m.manualTransactionId === id)
        remove(data.transfers, (t) => t.expenseManualTransactionId === id || t.incomeManualTransactionId === id)
      },
    },

    categories: {
      list: () => data.categories,
      create: (input) => insert(data.categories, { ...input, isDefault: false }),
      update: (input) => patch(data.categories, input),
      delete: ({ id }) => {
        remove(data.categories, (c) => c.id === id)
        remove(data.subcategories, (s) => s.categoryId === id)
        remove(data.plaidCategoryMappings, (m) => m.categoryId === id)
        remove(data.vendorMappings, (m) => m.categoryId === id)
        remove(data.budgets, (b) => b.categoryId === id)
        for (const row of [...data.transactionOverrides, ...data.manualTransactions]) {
          if (row.categoryId === id) Object.assign(row, { categoryId: null, subcategoryId: null })
        }
      },
    },
    subcategories: {
      list: ({ categoryId }) => data.subcategories.filter((s) => !categoryId || s.categoryId === categoryId),
      create: (input) => insert(data.subcategories, input),
      update: (input) => patch(data.subcategories, input),
      delete: ({ id }) => remove(data.subcategories, (s) => s.id === id),
    },
    plaidCategoryMappings: {
      list: () => data.plaidCategoryMappings,
      create: (input) => insert(data.plaidCategoryMappings, input),
      update: (input) => patch(data.plaidCategoryMappings, input),
      delete: ({ id }) => remove(data.plaidCategoryMappings, (m) => m.id === id),
    },
    vendorMappings: {
      list: () => data.vendorMappings,
      upsert: (input) => {
        remove(data.vendorMappings, (m) => m.vendorName === input.vendorName)
        return insert(data.vendorMappings, { ...input, source: 'user_defined' })
      },
      bulkRecategorize: ({ plaidTransactionIds, categoryId, subcategoryId }) => {
        for (const plaidTransactionId of plaidTransactionIds) {
          const existing = data.transactionOverrides.find((o) => o.plaidTransactionId === plaidTransactionId)
          if (existing) Object.assign(existing, { categoryId, subcategoryId })
          else insert(data.transactionOverrides, { plaidTransactionId, categoryId, subcategoryId, note: null })
        }
        return { updatedCount: plaidTransactionIds.length }
      },
    },

    budgets: {
      list: () => data.budgets,
      set: (input) => {
        remove(data.budgets, (b) => b.categoryId === input.categoryId && b.effectiveMonth === input.effectiveMonth)
        return insert(data.budgets, { ...input, period: 'monthly' })
      },
      delete: ({ id }) => remove(data.budgets, (b) => b.id === id),
    },
    transfers: {
      list: () => data.transfers,
      create: (input) => insert(data.transfers, { ...input, source: 'manual' }),
      createMany: ({ transfers }) => ({
        created: transfers.map((t) =>
          insert(data.transfers, { ...t, source: 'auto', expenseManualTransactionId: null, incomeManualTransactionId: null, note: null }),
        ),
        skipped: 0,
        failed: 0,
      }),
      delete: ({ id }) => remove(data.transfers, (t) => t.id === id),
    },
    transferDismissals: {
      list: () => data.transferDismissals,
      create: ({ expensePlaidTransactionId }) => void insert(data.transferDismissals, { expensePlaidTransactionId }),
    },
    transactionGroups: {
      list: () => ({
        groups: [...data.groups].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        members: data.members,
      }),
      create: (input) => insert(data.groups, { ...input, resolvedAt: null, createdAt: new Date().toISOString() }),
      update: (input) => patch(data.groups, input),
      delete: ({ id }) => {
        remove(data.groups, (g) => g.id === id)
        remove(data.members, (m) => m.groupId === id)
      },
      resolve: ({ id }) => patch(data.groups, { id, resolvedAt: new Date().toISOString() }),
      reopen: ({ id }) => patch(data.groups, { id, resolvedAt: null }),
      setGroup: ({ groupId, member }) => {
        const isSame = (m: typeof member) =>
          m.plaidTransactionId === member.plaidTransactionId && m.manualTransactionId === member.manualTransactionId
        remove(data.members, isSame)
        return groupId ? insert(data.members, { groupId, ...member }) : null
      },
      addMembers: ({ groupId, members }) => members.map((member) => insert(data.members, { groupId, ...member })),
      removeMembers: ({ memberIds }) => remove(data.members, (m) => memberIds.includes(m.id)),
    },

    investments: {
      holdings: ({ accountId }) => data.investments.holdings[accountId] ?? [],
      syncedAt: () => data.syncedAt,
      activity: ({ accountId, startDate, endDate }) => ({
        transactions: (data.investments.activity[accountId] ?? []).filter((t) => t.date >= startDate && t.date <= endDate),
        securities: data.investments.securities,
      }),
      transactions: ({ startDate, endDate }) => ({
        byItem: Object.fromEntries(
          connected().map((itemId) => {
            const accountIds = data.accounts.filter((a) => a.itemId === itemId).map((a) => a.account_id)
            return [
              itemId,
              data.investments.contributions.filter((t) => accountIds.includes(t.accountId) && t.date >= startDate && t.date <= endDate),
            ]
          }),
        ),
        itemErrors: [],
      }),
      priceHistory: ({ symbols, startDate, endDate }) => ({
        closes: Object.fromEntries(
          symbols.map((s) => [s, (data.investments.closes[s] ?? []).filter((c) => c.date >= startDate && c.date <= endDate)]),
        ),
        splits: [],
      }),
      latestPrices: ({ symbols }) =>
        Object.fromEntries(
          symbols
            .filter((s) => data.investments.today[s] !== undefined)
            .map((s) => [s, { price: data.investments.today[s], at: new Date().toISOString() }]),
        ),
    },
  }
  return procedures as DemoServer
}
