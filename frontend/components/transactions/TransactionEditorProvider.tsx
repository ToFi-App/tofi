import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { TransactionEditSheets } from '@/components/transactions/TransactionEditSheets'
import { SheetHostProvider } from '@/components/ui/SheetHost'
import { useTransactionEditor } from '@/hooks/useTransactionEditor'
import type { FeedItem } from '@/lib/transactions/resolveFeed'

/**
 * What a screen can do with the edit sheets: two or three things, stable for the provider's whole life.
 *
 * Everything else about the editor (which sheet is open, what is pending) changes constantly and is
 * wanted by nothing but the sheets. Handing a list the whole editor subscribed it to all of that, so
 * opening a sheet re-rendered the month behind it.
 */
export interface TransactionEditorActions {
  openTransaction: (item: FeedItem) => void
  openNewManual: () => void
  /**
   * Opens a group's sheet, from wherever a group pill is tapped — a feed row or the transaction
   * sheet itself. Closes the transaction sheet first: sheets stack in the order they open, so a
   * group opened over it would put any transaction tapped inside the group underneath.
   */
  openGroup: (groupId: string) => void
}

const ActionsContext = createContext<TransactionEditorActions | null>(null)

/** Which group's sheet is open, read only by the one GroupSheet mounted for the tab tree. */
interface OpenGroupState {
  groupId: string | null
  close: () => void
}
const OpenGroupContext = createContext<OpenGroupState | null>(null)

/**
 * Owns the edit-sheet state and renders the sheets, so the screen above it does neither.
 *
 * The bail-out this exists for is React's: `children` arrives as an element created by the parent,
 * and when this component re-renders for its own state that element is unchanged by reference, so
 * React skips the entire subtree. The screen therefore re-renders only when the screen's own data
 * changes — never because a sheet opened.
 *
 * That only works while the screen reads nothing of the editor's state. It reads ActionsContext,
 * whose value is memoized on callbacks that never change identity, so subscribing to it costs
 * nothing. The rest of the editor goes to the sheets as a prop and is offered to nothing else.
 */
export function TransactionEditorProvider({ feed, children }: { feed: FeedItem[]; children: React.ReactNode }) {
  const editor = useTransactionEditor(feed)
  const [openGroupId, setOpenGroupId] = useState<string | null>(null)
  const { closeDetailSheet } = editor

  const openGroup = useCallback(
    (groupId: string) => {
      closeDetailSheet()
      setOpenGroupId(groupId)
    },
    [closeDetailSheet],
  )
  const closeGroup = useCallback(() => setOpenGroupId(null), [])

  const actions = useMemo(
    () => ({ openTransaction: editor.openTransaction, openNewManual: editor.openNewManual, openGroup }),
    [editor.openTransaction, editor.openNewManual, openGroup],
  )
  const openGroupState = useMemo(() => ({ groupId: openGroupId, close: closeGroup }), [openGroupId, closeGroup])

  return (
    <ActionsContext.Provider value={actions}>
      <OpenGroupContext.Provider value={openGroupState}>
        {/* The host is mounted HERE, below both contexts and above the edit sheets, because both
            halves of that sandwich are load-bearing and neither survives being split across files.
            Below the contexts: a layer renders at the host's tree position, so every context its
            content reads has to sit above the host. Above the edit sheets: BottomSheet reads
            useHasSheetHost() where it is *written*, so sheets written outside the host present
            their own Modal — and a second Modal beside the host's is the sibling arrangement that
            dismisses the whole stack mid-reimbursement. */}
        <SheetHostProvider>
          {children}
          <TransactionEditSheets editor={editor} onOpenGroup={openGroup} />
        </SheetHostProvider>
      </OpenGroupContext.Provider>
    </ActionsContext.Provider>
  )
}

export function useTransactionEditorActions(): TransactionEditorActions {
  const actions = useContext(ActionsContext)
  if (!actions) throw new Error('useTransactionEditorActions must be used inside a TransactionEditorProvider')
  return actions
}

/** The open group, for the tab tree's one GroupSheet (AppGroupSheet). */
export function useOpenGroup(): OpenGroupState {
  const state = useContext(OpenGroupContext)
  if (!state) throw new Error('useOpenGroup must be used inside a TransactionEditorProvider')
  return state
}
