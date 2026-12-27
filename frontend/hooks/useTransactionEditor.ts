import { useCallback, useMemo, useState } from 'react'
import { Alert } from 'react-native'
import { useAccounts } from './useAccounts'
import { useCategories } from './useCategories'
import { useSubcategories } from './useSubcategories'
import { useTransactionOverrides } from './useTransactionOverrides'
import { useVendorMappings } from './useVendorMappings'
import { useTransfers } from './useTransfers'
import { useManualTransactions } from './useManualTransactions'
import { buildTransferInputs } from '@/lib/transfers/buildTransferInputs'
import { transferCandidates } from '@/lib/transfers/candidates'
import {
  openTransferFrom,
  openTransferFromManual,
  selectionAfterTransfer,
  transferReturnFor,
  type TransferReturn,
} from '@/lib/transfers/transferReturn'
import type { PendingTransfer } from '@/lib/transfers/buildTransferInputs'
import type { FeedItem, FeedLink } from '@/lib/transactions/resolveFeed'
import type { Account, Category, ManualTransaction, Subcategory, TransferKind } from '@/types/domain'
import { haptics } from '@/lib/ui/haptics'
import { isOptimisticId } from '@/lib/api/optimistic'
import { saveInBackground } from '@/lib/ui/saveInBackground'

// Handoffs between the sheets are synchronous. They used to be deferred behind a setTimeout
// because each sheet was its own native modal and iOS will not present one while another is
// dismissing — TransactionEditSheets now renders a single host whose content swaps in place, so
// there is no dismiss to wait out. Deleting the wait also deleted the bug it created: a timer that
// fired after the user had dismissed the sheet reopened it.

const LINK_FAILED = "Couldn't link these transactions"
const UNLINK_FAILED = "Couldn't remove this link"

export interface ManualInput {
  amount: string
  type: 'expense' | 'income'
  categoryId: string | null
  subcategoryId: string | null
  date: string
  note: string | null
}

export interface TransactionEditor {
  accounts: Account[]
  categories: Category[]
  subcategories: Subcategory[]
  activeSheetItem: FeedItem | null
  manualSheetOpen: boolean
  editingManual: ManualTransaction | null
  /** Opens the detail sheet for Plaid items, the manual edit sheet for manual ones. */
  openTransaction: (item: FeedItem) => void
  openNewManual: () => void
  closeDetailSheet: () => void
  closeManualSheet: () => void
  saveCategory: (input: { categoryId: string | null; subcategoryId: string | null; applyToVendor: boolean; note: string | null }) => void
  saveManual: (input: ManualInput) => void
  deleteManual: () => void
  /** Removes a single link from the open transaction, leaving its other links in place. */
  unlink: (link: FeedLink) => void
  /** Swaps the open sheet for the linked transaction's own, when it's in the feed. */
  openLink: (link: FeedLink) => void

  // Transfer flow. The detail sheet's "Mark as Transfer"/"Mark as Reimbursement" toggles hand
  // off to the transfer sheet, which hands a pending choice back to be saved with the category.
  transferItem: FeedItem | null
  transferCandidateItems: FeedItem[]
  transferForcedKind: TransferKind | undefined
  /** The pending choice, with counterpart ids resolved to items for the detail sheet's summary. */
  pendingTransfer: { kind: TransferKind; counterpartItems: FeedItem[]; amounts?: Record<string, number> } | null
  openTransfer: (forcedKind?: TransferKind) => void
  confirmTransfer: (input: { kind: TransferKind; counterpartIds: string[]; amounts?: Record<string, number> }) => void
  declineTransfer: () => void
  clearPendingTransfer: () => void
  unmarkTransfer: () => void
  /** Hands the manual edit (unsaved) to the transfer sheet the moment a mark toggle flips —
   *  the same immediate flow the Plaid detail sheet has. The link is written on save. */
  openManualTransfer: (input: ManualInput, forcedKind?: TransferKind) => void
  saveManualAndUnmarkTransfer: (input: ManualInput) => void
  /** True when the manual transaction being edited is already a leg of a transfer. */
  editingManualIsTransfer: boolean
  /** True when the manual transaction being edited is already part of a reimbursement. */
  editingManualIsReimbursed: boolean
}

// Owns every piece of state and every mutation behind the three transaction edit sheets, so any
// screen that lists transactions — the Transactions tab, the account detail sheet — gets the same
// editing behaviour by pairing this with <TransactionEditSheets />.
//
// Saving closes the sheet at once. The edit itself goes into a queue on the phone, so it needs no
// connection (useOutboxSync). Links between transactions do: they show in the feed before the server
// answers (lib/api/optimistic.ts), and a failure puts them back and says so (saveInBackground).
export function useTransactionEditor(feed: FeedItem[]): TransactionEditor {
  const [activeSheetItem, setActiveSheetItem] = useState<FeedItem | null>(null)
  const [manualSheetOpen, setManualSheetOpen] = useState(false)
  const [editingManual, setEditingManual] = useState<ManualTransaction | null>(null)
  const [transferItem, setTransferItem] = useState<FeedItem | null>(null)
  const [pendingTransfer, setPendingTransfer] = useState<PendingTransfer | null>(null)
  const [transferForcedKind, setTransferForcedKind] = useState<TransferKind | undefined>(undefined)
  /**
   * Where closing the transfer sheet returns to, captured when it opens.
   *
   * Non-null for the whole time the transfer sheet is open, which is what makes "every sheet closed"
   * unreachable from confirm or decline. See lib/transfers/transferReturn.ts.
   */
  const [transferReturn, setTransferReturn] = useState<TransferReturn | null>(null)

  const accounts = useAccounts()
  const categories = useCategories()
  const subcategories = useSubcategories()
  const overrides = useTransactionOverrides()
  const vendorMappings = useVendorMappings()
  const transfers = useTransfers()
  const manualTransactions = useManualTransactions()

  // The sheet holds the item it was opened with, but unlinking rewrites that item's links a moment
  // later. Re-resolving against the current feed keeps the open sheet showing the truth.
  const liveActiveSheetItem = useMemo(
    () => (activeSheetItem ? feed.find((i) => i.id === activeSheetItem.id) ?? activeSheetItem : null),
    [activeSheetItem, feed],
  )

  const openTransaction = useCallback((item: FeedItem) => {
    if (item.source === 'manual') {
      setEditingManual({
        id: item.id,
        amount: Math.abs(item.amount).toFixed(2),
        type: item.amount < 0 ? 'income' : 'expense',
        categoryId: item.categoryId,
        subcategoryId: item.subcategoryId,
        date: item.date,
        note: item.note,
      })
      setManualSheetOpen(true)
    } else {
      setActiveSheetItem(item)
    }
  }, [])

  // Looked up in the whole feed rather than trusted from the snapshot: the link only names the
  // counterpart, and its sheet needs the full item. Anything unsaved on the sheet being left is
  // dropped, as closing it would — including a pending transfer, which belongs to that item.
  const openLink = useCallback(
    (link: FeedLink) => {
      const counterpart = link.itemId ? feed.find((item) => item.id === link.itemId) : undefined
      if (!counterpart) return
      setPendingTransfer(null)
      // A manual counterpart opens the manual sheet, which only shows once the detail sheet lets go.
      if (counterpart.source === 'manual') setActiveSheetItem(null)
      openTransaction(counterpart)
    },
    [feed, openTransaction],
  )

  const openNewManual = useCallback(() => {
    setEditingManual(null)
    setManualSheetOpen(true)
  }, [])

  const closeManualSheet = useCallback(() => {
    setManualSheetOpen(false)
    setEditingManual(null)
    // Abandoning the edit abandons any counterpart picked for it — a pending link left behind
    // would silently attach to the next transaction whose sheet opens.
    setPendingTransfer(null)
  }, [])

  const saveCategory = useCallback(
    (input: { categoryId: string | null; subcategoryId: string | null; applyToVendor: boolean; note: string | null }) => {
      if (!activeSheetItem) return
      // One override row carries both edits, so a note is written whenever it changed even
      // if no category is picked — and a category-only save must not erase a saved note.
      const noteChanged = (input.note ?? null) !== (activeSheetItem.note ?? null)

      // None of these writes depend on another's result — the vendor mapping only needs the
      // input the user already typed, and every transfer leg references activeSheetItem/the
      // chosen counterparts — so they all go at once.
      const writes: (() => Promise<unknown>)[] = []
      const links: (() => Promise<unknown>)[] = []
      if (input.categoryId || noteChanged) {
        writes.push(() =>
          overrides.upsert({
            plaidTransactionId: activeSheetItem.id,
            categoryId: input.categoryId,
            subcategoryId: input.subcategoryId,
            note: input.note,
          }),
        )
        const { categoryId } = input
        if (categoryId && input.applyToVendor) {
          writes.push(() => vendorMappings.upsert({ vendorName: activeSheetItem.merchantName, categoryId, subcategoryId: input.subcategoryId }))
        }
      }
      if (pendingTransfer) {
        for (const transfer of buildTransferInputs(activeSheetItem, pendingTransfer, feed)) links.push(() => transfers.create(transfer))
      }

      haptics.success()
      setPendingTransfer(null)
      setActiveSheetItem(null)
      void saveInBackground("Couldn't save your changes", writes)
      void saveInBackground(LINK_FAILED, links)
    },
    [activeSheetItem, feed, overrides, pendingTransfer, transfers, vendorMappings],
  )

  // The transfer sheet needs the saved shape of the edit, but the feed hasn't refetched yet, so
  // project the input onto the existing item.
  const editedManualAsFeedItem = useCallback(
    (input: ManualInput): FeedItem | null => {
      if (!editingManual) return null
      const existing = feed.find((item) => item.id === editingManual.id)
      if (!existing) return null
      // The form's amount is unsigned; the feed convention is positive = expense, negative =
      // income (resolveFeed applies the same mapping). Handing the sheet an unsigned amount
      // made every manual income look like an expense, so its transfer/reimbursement
      // candidate lists were sign-inverted and the real counterpart never appeared.
      const signedAmount = input.type === 'expense' ? Number(input.amount) : -Number(input.amount)
      return { ...existing, amount: signedAmount, date: input.date }
    },
    [editingManual, feed],
  )

  /** Closes the manual sheet and saves it, along with any links to remove. */
  const commitManual = useCallback(
    (input: ManualInput, unlinks: (() => Promise<unknown>)[] = []) => {
      // Same contract as saveCategory: the counterpart picked in the transfer sheet is only
      // written when the edit itself is saved, so abandoning the edit abandons the link. The
      // transfer legs reference editingManual.id (already known) rather than anything the
      // update call returns, so the two writes have no data dependency and can run together.
      const save = () => (editingManual ? manualTransactions.update({ id: editingManual.id, ...input }) : manualTransactions.create(input))
      const links: (() => Promise<unknown>)[] = []
      const standIn = pendingTransfer ? editedManualAsFeedItem(input) : null
      if (pendingTransfer && standIn) {
        for (const transfer of buildTransferInputs(standIn, pendingTransfer, feed)) links.push(() => transfers.create(transfer))
      }

      haptics.success()
      closeManualSheet()
      void saveInBackground("Couldn't save this transaction", [save])
      void saveInBackground(LINK_FAILED, links)
      void saveInBackground(UNLINK_FAILED, unlinks)
    },
    [editingManual, manualTransactions, pendingTransfer, editedManualAsFeedItem, feed, transfers, closeManualSheet],
  )

  const saveManual = useCallback((input: ManualInput) => commitManual(input), [commitManual])

  const openTransfer = useCallback(
    (forcedKind?: TransferKind) => {
      if (!activeSheetItem) return
      const item = activeSheetItem
      setTransferForcedKind(forcedKind)
      // One transition rather than two setters, so no render can observe both sheets set or
      // neither. Batched anyway, but this is the version the sequence test drives.
      const { selection, transferReturn: destination } = openTransferFrom(item, editingManual?.id ?? null)
      setTransferReturn(destination)
      setActiveSheetItem(selection.detailItem)
      setTransferItem(selection.transferItem)
      setManualSheetOpen(selection.manualOpen)
    },
    [activeSheetItem, editingManual],
  )

  /**
   * Reopens whichever sheet the transfer flow came from.
   *
   * Reads the destination captured at open time rather than re-deriving it, so there is no path
   * where every sheet ends closed. The transferItem fallback covers a confirm arriving without a
   * recorded return — it cannot happen through the UI, but silently dismissing the user's edit is
   * the wrong answer if it ever does.
   */
  const resumeAfterTransfer = useCallback(() => {
    const destination = transferReturn ?? (transferItem ? transferReturnFor(transferItem, editingManual?.id ?? null) : null)
    setTransferReturn(null)
    if (!destination) return
    // selectionAfterTransfer, not two ad-hoc setters: it is the function the invariant test drives,
    // so shipping anything else would leave that test proving something the app does not do.
    const selection = selectionAfterTransfer(destination)
    setActiveSheetItem(selection.detailItem)
    setManualSheetOpen(selection.manualOpen)
  }, [transferReturn, transferItem, editingManual])

  // Confirming doesn't write anything yet — it hands the choice back to the sheet it came
  // from, which saves the edit and the transfer together.
  const confirmTransfer = useCallback(
    ({ kind, counterpartIds, amounts }: { kind: TransferKind; counterpartIds: string[]; amounts?: Record<string, number> }) => {
      setPendingTransfer({ kind, counterpartIds, amounts })
      setTransferItem(null)
      resumeAfterTransfer()
    },
    [transferReturn, resumeAfterTransfer],
  )

  const declineTransfer = useCallback(() => {
    setTransferItem(null)
    resumeAfterTransfer()
  }, [resumeAfterTransfer])

  /**
   * The writes that remove these links, or null (having said why) while one is still being created and
   * has no id to remove it by. unmark rather than delete, so the dismissal it writes stops the next
   * detection pass re-creating the pair the user just took apart.
   */
  const unlinkWrites = useCallback(
    (links: FeedLink[]) => {
      if (links.some((link) => isOptimisticId(link.recordId))) {
        Alert.alert('Still saving this link', 'Try again in a moment.')
        return null
      }
      return links.map((link) => () => transfers.unmark({ id: link.recordId }))
    },
    [transfers],
  )

  const unlink = useCallback(
    (link: FeedLink) => {
      const writes = unlinkWrites([link])
      if (writes) void saveInBackground(UNLINK_FAILED, writes)
    },
    [unlinkWrites],
  )

  // Unmarking drops every link the item has. Driven off item.links rather than item.transferId:
  // a reimbursed expense can hold several links and is never stamped with a transferId at all, so
  // the old guard on transferId made unmarking one silently do nothing. The live item, whose links
  // are current: one unlinked since the sheet opened is already gone.
  const unmarkTransfer = useCallback(() => {
    if (!liveActiveSheetItem) return
    const writes = unlinkWrites(liveActiveSheetItem.links)
    if (!writes) return
    setActiveSheetItem(null)
    void saveInBackground("Couldn't unlink this transaction", writes)
  }, [liveActiveSheetItem, unlinkWrites])

  // The manual-edit counterpart of the detail sheet's toggles: hand the (unsaved) edit to the
  // transfer sheet the moment a toggle flips. The manual sheet closes but keeps editingManual —
  // that's how confirm/decline know to come back here rather than to the detail sheet.
  const openManualTransfer = useCallback(
    (input: ManualInput, forcedKind?: TransferKind) => {
      const item = editedManualAsFeedItem(input)
      if (!item) return
      // Set (or cleared) explicitly: a forced kind left over from an earlier reimbursement
      // flow would otherwise lock a plain transfer marking to the wrong kind.
      setTransferForcedKind(forcedKind)
      const { selection, transferReturn: destination } = openTransferFromManual(item)
      setTransferReturn(destination)
      setActiveSheetItem(selection.detailItem)
      setTransferItem(selection.transferItem)
      setManualSheetOpen(selection.manualOpen)
    },
    [editedManualAsFeedItem],
  )

  const saveManualAndUnmarkTransfer = useCallback(
    (input: ManualInput) => {
      const writes = unlinkWrites(editedManualAsFeedItem(input)?.links ?? [])
      if (writes) commitManual(input, writes)
    },
    [commitManual, editedManualAsFeedItem, unlinkWrites],
  )

  const transferCandidateItems = useMemo(
    () => (transferItem ? transferCandidates(feed, transferItem) : []),
    [feed, transferItem],
  )

  const resolvedPendingTransfer = useMemo(() => {
    if (!pendingTransfer) return null
    const counterpartItems = pendingTransfer.counterpartIds
      .map((id) => feed.find((i) => i.id === id))
      .filter((i): i is FeedItem => i != null)
    return { kind: pendingTransfer.kind, counterpartItems, amounts: pendingTransfer.amounts }
  }, [pendingTransfer, feed])

  const deleteManual = useCallback(() => {
    if (!editingManual) return
    const feedItem = feed.find((item) => item.id === editingManual.id)
    const isReimbursed = feedItem?.reimbursedAmount != null || feedItem?.isReimbursementIncome === true
    const isTransferLeg = feedItem?.transferKind != null

    haptics.warn()
    Alert.alert(
      isTransferLeg
        ? 'This transaction is part of a transfer. Deleting it also removes the transfer. Delete anyway?'
        : isReimbursed
          ? 'This transaction is part of a reimbursement. Delete anyway?'
          : 'Delete this transaction?',
      undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            closeManualSheet()
            void saveInBackground("Couldn't delete this transaction", [() => manualTransactions.delete(editingManual)])
          },
        },
      ],
    )
  }, [editingManual, feed, manualTransactions, closeManualSheet])

  return {
    accounts: accounts.data ?? [],
    categories: categories.data ?? [],
    subcategories: subcategories.data ?? [],
    activeSheetItem: liveActiveSheetItem,
    manualSheetOpen,
    editingManual,
    openTransaction,
    openNewManual,
    // Dismissing the detail sheet discards the transfer chosen alongside it — nothing was
    // written yet, and leaving it pending would attach it to the next item opened.
    closeDetailSheet: useCallback(() => {
      setActiveSheetItem(null)
      setPendingTransfer(null)
    }, []),
    closeManualSheet,
    saveCategory,
    saveManual,
    deleteManual,
    unlink,
    openLink,

    transferItem,
    transferCandidateItems,
    transferForcedKind,
    pendingTransfer: resolvedPendingTransfer,
    openTransfer,
    confirmTransfer,
    declineTransfer,
    clearPendingTransfer: useCallback(() => setPendingTransfer(null), []),
    unmarkTransfer,
    openManualTransfer,
    saveManualAndUnmarkTransfer,
    editingManualIsTransfer: editingManual
      ? feed.find((item) => item.id === editingManual.id)?.transferKind != null
      : false,
    editingManualIsReimbursed: (() => {
      if (!editingManual) return false
      const item = feed.find((candidate) => candidate.id === editingManual.id)
      // Either leg counts: a reimbursed expense carries reimbursedAmount, the payback income
      // carries isReimbursementIncome — neither is stamped with a transferKind.
      return item ? item.reimbursedAmount != null || item.isReimbursementIncome : false
    })(),
  }
}
