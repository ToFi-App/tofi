import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import type { SheetScroll } from '@/components/ui/BottomSheet'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import { CategoryPicker } from '@/components/categories/CategoryPicker'
import { LinkedTransactions } from '@/components/transactions/LinkedTransactions'
import { TransactionSummary } from '@/components/transactions/TransactionSummary'
import { ChoiceChip, ChoiceChips } from '@/components/ui/ChoiceChip'
import { FormSection, ToggleRow } from '@/components/ui/FormSection'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { formatAmount } from '@/lib/format/money'
import { colors, fieldFill, hexToRgba } from '@/constants/theme'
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
  onClose: () => void
  onSave: (input: { categoryId: string | null; subcategoryId: string | null; applyToVendor: boolean; note: string | null }) => void
  onOpenTransfer: (forcedKind?: TransferKind) => void
  onClearPendingTransfer: () => void
  onUnmarkTransfer: () => void
  onUnlink: (link: FeedLink) => void
  onOpenLink: (link: FeedLink) => void
  /** The group pill under the amount: closes this sheet and opens the group. */
  onOpenGroup: (groupId: string) => void
}

export function TransactionDetailSheet({ sheetScroll, item, categories, subcategories, pendingTransfer, onClose, onSave, onOpenTransfer, onClearPendingTransfer, onUnmarkTransfer, onUnlink, onOpenLink, onOpenGroup }: TransactionDetailSheetProps) {
  const [categoryId, setCategoryId] = useState<string | null>(item?.categoryId ?? null)
  const [subcategoryId, setSubcategoryId] = useState<string | null>(item?.subcategoryId ?? null)
  // Off by default: a one-off recategorization shouldn't quietly become a rule for every future
  // charge from this merchant. Opting in is one tap, right under the category it would apply.
  const [applyToVendor, setApplyToVendor] = useState(false)
  const [note, setNote] = useState(item?.note ?? '')
  const [markReimbursed, setMarkReimbursed] = useState(false)
  const [markTransfer, setMarkTransfer] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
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

      <ScrollView {...sheetScroll.scrollProps} className="px-6" contentContainerClassName="gap-6 pb-10">
        <TransactionSummary item={item} group={groupPill} onOpenGroup={onOpenGroup} />

        {/* The category is settled far more often than it's changed, so the sheet shows what it
            currently is and keeps the picker — a wide scrolling strip of tiles — behind a tap. */}
        <FormSection label="Category">
          <Pressable
            onPress={() => setPickerOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityState={{ expanded: pickerOpen }}
            className="h-[48px] flex-row items-center justify-between rounded-full pl-2 pr-4"
            // Washed in the category's own colour, its icon on white.
            style={{ backgroundColor: selectedCategory ? hexToRgba(selectedCategory.color, 0.14) : fieldFill }}
          >
            <View className="flex-row items-center gap-2">
              <View
                className="h-8 w-8 items-center justify-center rounded-full bg-surface"
              >
                <CategoryIcon icon={selectedCategory?.icon ?? null} size={16} color={selectedCategory?.color} />
              </View>
              <Text className="font-sansMed text-base text-textPrimary">
                {selectedCategory?.name ?? 'Uncategorized'}
              </Text>
            </View>
            <Ionicons name={pickerOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textPrimary} />
          </Pressable>

          {pickerOpen ? (
            <CategoryPicker
              isFullBleed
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

          {availableSubcategories.length > 0 ? (
            <ChoiceChips>
              {availableSubcategories.map((sub) => (
                <ChoiceChip key={sub.id} label={sub.name} selected={subcategoryId === sub.id} onPress={() => setSubcategoryId(sub.id)} />
              ))}
            </ChoiceChips>
          ) : null}

          {categoryChanged ? (
            <ToggleRow label={`Apply to all future ${item.merchantName}?`} value={applyToVendor} onChange={setApplyToVendor} />
          ) : null}
        </FormSection>

        {/* The placeholder is the name the row currently shows — what a saved note replaces. */}
        <FormSection>
          <TextField label="Note" value={note} onChangeText={setNote} placeholder={item.merchantName} />
        </FormSection>

        {/* In a group only through the expense it pays back, there's no membership to change here,
            and the pill under the amount already names the group. */}
        {canJoinGroup(item) && !(group && isGroupDerived) ? <GroupField itemId={item.id} memberRef={memberRefFor(item)} /> : null}

        {isLinkedReimbursement ? null : (
          <FormSection>
            {/* Both sides can start a reimbursement: an income is "this money paid me back", an
                expense is "this cost got paid back" — the expense side is also where several
                incomes can be linked against one cost in a single pass. */}
            <ToggleRow
              label={item.amount > 0 ? 'Mark as Reimbursed' : 'Mark as Reimbursement'}
              value={effectiveMarkReimbursed}
              onChange={(next) => {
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

            {isReimbursementPending && transferType ? (
              <View className="rounded-lg border p-4" style={{ borderColor: transferType.color, backgroundColor: hexToRgba(transferType.color, 0.08) }}>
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

            <ToggleRow
              label="Mark as Transfer"
              value={effectiveMarkTransfer}
              onChange={(next) => {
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

            {isTransferPending && transferType ? (
              <View className="rounded-lg border p-4" style={{ borderColor: transferType.color, backgroundColor: hexToRgba(transferType.color, 0.08) }}>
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
          </FormSection>
        )}

        <LinkedTransactions item={item} onUnlink={onUnlink} onOpen={onOpenLink} />

        <Button size="large" label="Save Changes" onPress={handleSave} />
      </ScrollView>
    </>
  )
}
