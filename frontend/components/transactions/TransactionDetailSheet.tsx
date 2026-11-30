import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Switch, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import type { SheetScroll } from '@/components/ui/BottomSheet'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import { CategoryPicker } from '@/components/categories/CategoryPicker'
import { LinkedTransactions } from '@/components/transactions/LinkedTransactions'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { formatAmount } from '@/lib/format/money'
import { formatFullDate } from '@/lib/format/date'
import { amountSign, transactionAmountColor } from '@/lib/transactions/amountDisplay'
import { linkPillLabel } from '@/lib/transactions/linkSummary'
import { useAccountMarks } from '@/hooks/useAccountMarks'
import { AccountMarkChip } from '@/components/accounts/AccountMarkChip'
import { colors, hexToRgba } from '@/constants/theme'
import { TRANSFER_TYPES } from '@/lib/transfers/registry'
import type { FeedItem, FeedLink } from '@/lib/transactions/resolveFeed'
import type { Category, Subcategory, TransferKind } from '@/types/domain'
import { SheetHeader } from '@/components/ui/SheetHeader'
import { GroupField, useItemGroup } from '@/components/groups/GroupField'
import { canJoinGroup, memberRefFor } from '@/lib/groups/groups'

interface TransactionDetailSheetProps {
  /** Owned by the single sheet host, so drag-to-dismiss tracks whichever content is showing. */
  sheetScroll: SheetScroll
  item: FeedItem | null
  categories: Category[]
  subcategories: Subcategory[]
  pendingTransfer: { kind: TransferKind; counterpartItems: FeedItem[]; amounts?: Record<string, number> } | null
  /** Covers the save's whole run of writes, not one mutation — see isSavingDetail on the editor. */
  isSaving: boolean
  onClose: () => void
  onSave: (input: { categoryId: string | null; subcategoryId: string | null; applyToVendor: boolean; note: string | null }) => void
  onOpenTransfer: (forcedKind?: TransferKind) => void
  onClearPendingTransfer: () => void
  onUnmarkTransfer: () => void
  onUnlink: (link: FeedLink) => Promise<void>
  onOpenLink: (link: FeedLink) => void
  /** The group pill under the amount: closes this sheet and opens the group. */
  onOpenGroup: (groupId: string) => void
}

export function TransactionDetailSheet({ sheetScroll, item, categories, subcategories, pendingTransfer, isSaving, onClose, onSave, onOpenTransfer, onClearPendingTransfer, onUnmarkTransfer, onUnlink, onOpenLink, onOpenGroup }: TransactionDetailSheetProps) {
  const [categoryId, setCategoryId] = useState<string | null>(item?.categoryId ?? null)
  const [subcategoryId, setSubcategoryId] = useState<string | null>(item?.subcategoryId ?? null)
  // Off by default: a one-off recategorization shouldn't quietly become a rule for every future
  // charge from this merchant. Opting in is one tap, right under the category it would apply.
  const [applyToVendor, setApplyToVendor] = useState(false)
  const [note, setNote] = useState(item?.note ?? '')
  const [markReimbursed, setMarkReimbursed] = useState(false)
  const [markTransfer, setMarkTransfer] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const accountMarks = useAccountMarks()
  // Above the early return, so the hook order holds while the sheet is empty.
  const { group, isDerived: isGroupDerived } = useItemGroup(item?.id ?? null)

  useEffect(() => {
    setCategoryId(item?.categoryId ?? null)
    setSubcategoryId(item?.subcategoryId ?? null)
    setApplyToVendor(false)
    setNote(item?.note ?? '')
    // Both legs count as "already reimbursed": reimbursedAmount marks the expense side,
    // isReimbursementIncome the income side. Seeding from the expense field alone left the
    // toggle OFF on an already-linked income — flipping it on offered the expense list again,
    // and saving created a second transfer row for that income — one the DB once refused with a
    // raw duplicate-key error, and that would now pair the two a second time.
    setMarkReimbursed(item?.reimbursedAmount != null || item?.isReimbursementIncome === true)
    setMarkTransfer(item?.transferKind != null)
    setPickerOpen(false)
  }, [item?.id])

  // Unlinking from this sheet keeps it open on the same transaction, now no longer reimbursed. The
  // toggles come back at that point, and must come back off: left seeded "on", saving would read as
  // "mark it reimbursed" and send the user straight back into the matcher.
  const isReimbursedNow = item?.reimbursedAmount != null || item?.isReimbursementIncome === true
  useEffect(() => {
    setMarkReimbursed(isReimbursedNow)
  }, [isReimbursedNow])

  if (!item) return null

  const accountMark = item.accountId ? accountMarks.get(item.accountId) ?? null : null
  const amountColor = transactionAmountColor(item)
  const pillLabel = linkPillLabel(item)
  const selectedCategory = categories.find((c) => c.id === categoryId) ?? null
  // The vendor rule only means something when the category is being changed — it's what would be
  // applied — so the toggle appears then and not otherwise.
  const categoryChanged = categoryId !== (item.categoryId ?? null) || subcategoryId !== (item.subcategoryId ?? null)
  const availableSubcategories = subcategories.filter((s) => s.categoryId === categoryId)
  const wasTransfer = item.transferKind != null
  const wasReimbursed = item.reimbursedAmount != null || item.isReimbursementIncome
  const isReimbursementPending = pendingTransfer?.kind === 'reimbursement'
  const isTransferPending = pendingTransfer != null && pendingTransfer.kind !== 'reimbursement'
  const effectiveMarkReimbursed = markReimbursed || isReimbursementPending
  const effectiveMarkTransfer = markTransfer || isTransferPending
  // Already linked as a reimbursement: the Reimbursement card at the foot of the sheet says so and
  // holds the way out (Unlink), so the two "Mark as" toggles would only repeat it — and the transfer
  // one can't apply while the link stands. They come back once it's unlinked.
  const isLinkedReimbursement = wasReimbursed && item.links.some((l) => l.kind === 'reimbursement')
  // A payback in a group wears the group's pill under its amount, in the group's colour, in place
  // of the reimbursement pill: the group is what it's tied to, and the card below already names the
  // expense. Tapping it opens the group.
  const groupPill = item.isReimbursementIncome && group ? group : null

  function handleSave() {
    if (!effectiveMarkTransfer && wasTransfer) {
      onUnmarkTransfer()
    } else if (effectiveMarkTransfer && !wasTransfer && !isTransferPending) {
      onOpenTransfer()
    } else if (!effectiveMarkReimbursed && wasReimbursed) {
      onUnmarkTransfer()
    } else if (effectiveMarkReimbursed && !wasReimbursed && !isReimbursementPending) {
      onOpenTransfer('reimbursement')
    } else {
      onSave({
        categoryId,
        subcategoryId,
        applyToVendor: categoryChanged && applyToVendor,
        note: note.trim().length > 0 ? note.trim() : null,
      })
    }
  }

  const transferType = pendingTransfer ? TRANSFER_TYPES[pendingTransfer.kind] : null

  return (
    <>
      <SheetHeader title={item.merchantName} onClose={onClose} />

      <ScrollView {...sheetScroll.scrollProps} className="px-5" contentContainerClassName="gap-4 pb-10">
        {/* The transaction itself, centred: which card it hit, what it came to, when. */}
        <View className="items-center gap-3 pt-1">
          <AccountMarkChip mark={accountMark} ringColor={amountColor} size={56} />

          <Text className="font-display text-2xl" style={{ color: amountColor }}>
            {amountSign(item)}{formatAmount(Math.abs(item.amount))}
          </Text>
          <Text className="font-sansMed text-sm text-textSecondary">{formatFullDate(item.date)}</Text>

          {item.pending ? (
            <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: hexToRgba(colors.textMuted, 0.14) }}>
              <Text className="font-sansMed text-xs" style={{ color: colors.textMuted }}>
                Pending — not yet reflected in the account balance
              </Text>
            </View>
          ) : null}

          {groupPill ? (
            <Pressable
              onPress={() => onOpenGroup(groupPill.id)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Open group ${groupPill.name}`}
              className="flex-row items-center gap-0.5 rounded-full px-2.5 py-1"
              style={{ backgroundColor: hexToRgba(groupPill.color, 0.14) }}
            >
              <Text className="font-sansMed text-xs" numberOfLines={1} style={{ color: groupPill.color }}>
                Group: {groupPill.name}
              </Text>
              <Ionicons name="chevron-forward" size={11} color={groupPill.color} />
            </Pressable>
          ) : pillLabel ? (
            <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: hexToRgba(colors.reimbursed, 0.14) }}>
              <Text className="font-sansMed text-xs" style={{ color: colors.reimbursed }}>{pillLabel}</Text>
            </View>
          ) : null}
        </View>

        {/* The category is settled far more often than it's changed, so the sheet shows what it
            currently is and keeps the picker — a wide scrolling strip of tiles — behind a tap. */}
        <View className="gap-2">
          <Text className="font-sansMed text-sm text-textSecondary">Category</Text>
          <Pressable
            onPress={() => setPickerOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityState={{ expanded: pickerOpen }}
            className="flex-row items-center justify-between rounded-md border border-border px-3 py-3"
          >
            <View className="flex-row items-center gap-2">
              <View
                className="h-8 w-8 items-center justify-center rounded-full"
                style={{ backgroundColor: hexToRgba(selectedCategory?.color ?? colors.textMuted, 0.18) }}
              >
                <CategoryIcon icon={selectedCategory?.icon ?? null} size={16} color={selectedCategory?.color} />
              </View>
              <Text className="font-sansMed text-base text-textPrimary">
                {selectedCategory?.name ?? 'Uncategorized'}
              </Text>
            </View>
            <Ionicons name={pickerOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
          </Pressable>

          {pickerOpen ? (
            <CategoryPicker
              categories={categories}
              selectedCategoryId={categoryId}
              onSelect={(id) => {
                setCategoryId(id)
                setSubcategoryId(null)
                // Collapse on choice: the answer is now on the row above, and leaving the strip
                // open pushes everything below it off screen.
                setPickerOpen(false)
              }}
            />
          ) : null}
        </View>

        {availableSubcategories.length > 0 ? (
          <View className="flex-row flex-wrap gap-2">
            {availableSubcategories.map((sub) => (
              <Text
                key={sub.id}
                onPress={() => setSubcategoryId(sub.id)}
                className={`rounded-full border px-3 py-2 font-sansMed text-sm ${
                  subcategoryId === sub.id ? 'border-primary bg-primaryMuted text-primary' : 'border-border text-textSecondary'
                }`}
              >
                {sub.name}
              </Text>
            ))}
          </View>
        ) : null}

        {categoryChanged ? (
          <View className="flex-row items-center justify-between py-1">
            <Text className="flex-1 pr-3 font-sans text-base text-textPrimary" numberOfLines={2}>
              Apply to all future {item.merchantName}?
            </Text>
            <Switch value={applyToVendor} onValueChange={setApplyToVendor} />
          </View>
        ) : null}

        {/* The placeholder is the name the row currently shows — what a saved note replaces. */}
        <TextField
          label="Note (optional)"
          value={note}
          onChangeText={setNote}
          placeholder={item.merchantName}
        />

        {/* In a group only through the expense it pays back, there's no membership to change here,
            and the pill under the amount already names the group. */}
        {canJoinGroup(item) && !(group && isGroupDerived) ? <GroupField itemId={item.id} memberRef={memberRefFor(item)} /> : null}

        {isLinkedReimbursement ? null : (
          <>
          {/* Both sides can start a reimbursement: an income is "this money paid me back", an
              expense is "this cost got paid back" — the expense side is also where several
              incomes can be linked against one cost in a single pass. */}
          <View className="flex-row items-center justify-between py-3">
            <Text className="flex-1 pr-3 font-sans text-base text-textPrimary">
              {item.amount > 0 ? 'Mark as Reimbursed' : 'Mark as Reimbursement'}
            </Text>
            <Switch
              value={effectiveMarkReimbursed}
              onValueChange={(next) => {
                setMarkReimbursed(next)
                if (next) {
                  setMarkTransfer(false)
                  if (isTransferPending) onClearPendingTransfer()
                  if (!isReimbursementPending) onOpenTransfer('reimbursement')
                } else {
                  if (isReimbursementPending) onClearPendingTransfer()
                }
              }}
            />
          </View>

          {isReimbursementPending && transferType ? (
            <View className="rounded-lg border px-3 py-3" style={{ borderColor: transferType.color, backgroundColor: hexToRgba(transferType.color, 0.08) }}>
              <View className="flex-row items-center gap-2">
                <Ionicons name={transferType.icon} size={14} color={transferType.color} />
                <Text className="font-sansMed text-sm" style={{ color: transferType.color }}>{transferType.label}</Text>
              </View>
              {pendingTransfer.counterpartItems.length > 0 ? (
                // A split income names each charge's share of its total, so the summary reads as the
                // allocation the user just made.
                pendingTransfer.counterpartItems.map((linked) => (
                  <Text key={linked.id} className="mt-1 font-sans text-sm text-textSecondary" numberOfLines={1}>
                    {linked.merchantName} · {pendingTransfer.amounts?.[linked.id] != null
                    ? `${formatAmount(pendingTransfer.amounts[linked.id])} of ${formatAmount(Math.abs(linked.amount))}`
                    : formatAmount(Math.abs(linked.amount))}
                  </Text>
                ))
              ) : null}
            </View>
          ) : null}

          <View className="flex-row items-center justify-between py-3">
            <Text className="flex-1 pr-3 font-sans text-base text-textPrimary">Mark as Transfer</Text>
            <Switch
              value={effectiveMarkTransfer}
              onValueChange={(next) => {
                setMarkTransfer(next)
                if (next) {
                  setMarkReimbursed(false)
                  if (isReimbursementPending) onClearPendingTransfer()
                  if (!isTransferPending) onOpenTransfer()
                } else {
                  if (isTransferPending) onClearPendingTransfer()
                }
              }}
            />
          </View>

          {isTransferPending && transferType ? (
            <View className="rounded-lg border px-3 py-3" style={{ borderColor: transferType.color, backgroundColor: hexToRgba(transferType.color, 0.08) }}>
              <View className="flex-row items-center gap-2">
                <Ionicons name={transferType.icon} size={14} color={transferType.color} />
                <Text className="font-sansMed text-sm" style={{ color: transferType.color }}>{transferType.label}</Text>
              </View>
              {pendingTransfer.counterpartItems.length > 0 ? (
                pendingTransfer.counterpartItems.map((linked) => (
                  <Text key={linked.id} className="mt-1 font-sans text-sm text-textSecondary" numberOfLines={1}>
                    Linked to {linked.merchantName} · {formatAmount(Math.abs(linked.amount))}
                  </Text>
                ))
              ) : (
                <Text className="mt-1 font-sans text-sm text-textMuted">No match selected</Text>
              )}
            </View>
          ) : null}
          </>
        )}

        <LinkedTransactions item={item} onUnlink={onUnlink} onOpen={onOpenLink} />

        <Button label="Save Changes" onPress={handleSave} loading={isSaving} />
      </ScrollView>
    </>
  )
}
