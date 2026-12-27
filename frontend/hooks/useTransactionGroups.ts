import { useMemo } from 'react'
import { api } from '@/lib/api/client'
import { newId } from '@/lib/api/newId'
import { effectiveGroupIdByItemId } from '@/lib/groups/groups'
import { forgetGroup, groupOutbox, memberOutbox } from '@/lib/outbox/outbox'
import { useQueued } from '@/hooks/useQueued'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import type { MemberRef } from '@/lib/groups/groups'
import type { TransactionGroup, TransactionGroupMember } from '@/types/domain'

const NO_GROUPS: TransactionGroup[] = []
const NO_MEMBERS: TransactionGroupMember[] = []

/**
 * Transaction groups and their members (docs/transaction-groups.md), plus the lookups every
 * surface needs. Every change goes through a queue on the phone, like useManualTransactions. A new group
 * takes its id from the caller (newId), so its sheet can open and be used before it is saved.
 */
export function useTransactionGroups() {
  const query = api.transactionGroups.list.useQuery()
  const shownGroups = useQueued(query.data?.groups, groupOutbox)
  const shownMembers = useQueued(query.data?.members, memberOutbox)

  const groups = shownGroups ?? NO_GROUPS
  const members = shownMembers ?? NO_MEMBERS
  const groupById = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups])
  // Includes paybacks linked to a member expense as reimbursements (effectiveGroupIdByItemId), so
  // every surface — totals, the Calendar's hiding, pills, the picker — sees the same membership.
  const { feed } = useTransactionFeed()
  const feedById = useMemo(() => new Map(feed.map((item) => [item.id, item])), [feed])
  const groupIdByItem = useMemo(() => effectiveGroupIdByItemId(members, feedById), [members, feedById])

  function change(id: string, changes: Partial<TransactionGroup>) {
    const group = groupById.get(id)
    if (group) groupOutbox.save({ ...group, ...changes })
  }

  return {
    groups,
    members,
    groupById,
    /** Feed id → group id, stored members plus linked paybacks. */
    groupIdByItem,
    feedById,
    isLoading: query.isLoading,
    error: query.error,
    create: async (input: Pick<TransactionGroup, 'id' | 'name' | 'color' | 'icon'>) =>
      groupOutbox.add({ ...input, resolvedAt: null, createdAt: new Date().toISOString() }),
    update: async ({ id, ...changes }: { id: string } & Partial<Pick<TransactionGroup, 'name' | 'color' | 'icon'>>) => change(id, changes),
    resolve: async ({ id }: { id: string }) => change(id, { resolvedAt: new Date().toISOString() }),
    reopen: async ({ id }: { id: string }) => change(id, { resolvedAt: null }),
    delete: async ({ id }: { id: string }) => {
      const group = groupById.get(id)
      if (group) groupOutbox.remove(group)
      forgetGroup(id)
    },
    /** Puts transactions in a group, out of any other they were in. */
    addMembers: async (input: { groupId: string; members: MemberRef[] }) => {
      for (const ref of input.members) memberOutbox.save({ id: newId(), groupId: input.groupId, ...ref })
    },
    removeMember: async (member: TransactionGroupMember) => memberOutbox.remove(member),
  }
}
