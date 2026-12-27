import { useMemo } from 'react'
import { api } from '@/lib/api/client'
import { isOptimisticId, optimisticId, writeOptimistically } from '@/lib/api/optimistic'
import { effectiveGroupIdByItemId } from '@/lib/groups/groups'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import type { MemberRef } from '@/lib/groups/groups'
import type { TransactionGroup, TransactionGroupMember } from '@/types/domain'

const NO_GROUPS: TransactionGroup[] = []
const NO_MEMBERS: TransactionGroupMember[] = []

/**
 * Transaction groups and their members (docs/transaction-groups.md), plus the lookups every
 * surface needs. Writes show at once and are then confirmed by a refetch of the one list query, which
 * returns groups and members together, so the two halves can't end up disagreeing. Creating a group is
 * the exception: its sheet opens next, and that needs the real id.
 */
export function useTransactionGroups() {
  const utils = api.useUtils()
  const query = api.transactionGroups.list.useQuery()
  const invalidate = () => utils.transactionGroups.list.invalidate()

  const create = api.transactionGroups.create.useMutation({ onSuccess: invalidate })
  const update = api.transactionGroups.update.useMutation()
  const remove = api.transactionGroups.delete.useMutation()
  const resolve = api.transactionGroups.resolve.useMutation()
  const reopen = api.transactionGroups.reopen.useMutation()
  const addMembers = api.transactionGroups.addMembers.useMutation()
  const removeMembers = api.transactionGroups.removeMembers.useMutation()

  type Data = { groups: TransactionGroup[]; members: TransactionGroupMember[] }
  function write<R>(request: () => Promise<R>, apply: (data: Data) => Data, applySaved?: (data: Data, saved: R) => Data) {
    return writeOptimistically('transactionGroups', utils.transactionGroups.list, { apply, applySaved, request })
  }
  const patchGroup = (id: string, patch: Partial<TransactionGroup>) => (data: Data) => ({
    ...data,
    groups: data.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)),
  })

  const groups = query.data?.groups ?? NO_GROUPS
  const members = query.data?.members ?? NO_MEMBERS
  const groupById = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups])
  // Includes paybacks linked to a member expense as reimbursements (effectiveGroupIdByItemId), so
  // every surface — totals, the Calendar's hiding, pills, the picker — sees the same membership.
  const { feed } = useTransactionFeed()
  const feedById = useMemo(() => new Map(feed.map((item) => [item.id, item])), [feed])
  const groupIdByItem = useMemo(() => effectiveGroupIdByItemId(members, feedById), [members, feedById])

  return {
    groups,
    members,
    groupById,
    /** Feed id → group id, stored members plus linked paybacks. */
    groupIdByItem,
    feedById,
    isLoading: query.isLoading,
    error: query.error,
    isSaving:
      create.isLoading || update.isLoading || remove.isLoading || resolve.isLoading ||
      reopen.isLoading || addMembers.isLoading || removeMembers.isLoading,
    create: create.mutateAsync,
    update: (input: Parameters<typeof update.mutateAsync>[0]) => write(() => update.mutateAsync(input), patchGroup(input.id, input)),
    delete: (input: { id: string }) =>
      write(
        () => remove.mutateAsync(input),
        (data) => ({
          groups: data.groups.filter((g) => g.id !== input.id),
          members: data.members.filter((m) => m.groupId !== input.id),
        }),
      ),
    resolve: (input: { id: string }) =>
      write(() => resolve.mutateAsync(input), patchGroup(input.id, { resolvedAt: new Date().toISOString() })),
    reopen: (input: { id: string }) => write(() => reopen.mutateAsync(input), patchGroup(input.id, { resolvedAt: null })),
    /** Puts transactions in a group; `from` takes one out of the group it was in, as a single change. */
    addMembers: (input: { groupId: string; members: MemberRef[] }, from?: TransactionGroupMember) => {
      const added = input.members.map((ref) => ({ id: optimisticId(), groupId: input.groupId, ...ref }))
      const without = (data: Data) => (from ? data.members.filter((m) => m.id !== from.id) : data.members)
      return write(
        async () => {
          if (from && isOptimisticId(from.id)) throw new Error('Still adding this transaction. Try again in a moment.')
          if (from) await removeMembers.mutateAsync({ groupId: from.groupId, memberIds: [from.id] })
          return addMembers.mutateAsync(input)
        },
        (data) => ({ ...data, members: [...without(data), ...added] }),
        (data, saved) => ({ ...data, members: [...without(data), ...saved] }),
      )
    },
    removeMembers: (input: Parameters<typeof removeMembers.mutateAsync>[0]) =>
      write(
        () => {
          // Just added and not yet confirmed: the server doesn't know it by this id.
          if (input.memberIds.some(isOptimisticId)) throw new Error('Still adding this transaction. Try again in a moment.')
          return removeMembers.mutateAsync(input)
        },
        (data) => ({ ...data, members: data.members.filter((m) => !input.memberIds.includes(m.id)) }),
      ),
  }
}
