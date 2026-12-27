import { useState } from 'react'
import { Stack } from 'expo-router'
import { useTransactionEditorActions } from '@/components/transactions/TransactionEditorProvider'
import { NewGroupSheet } from '@/components/groups/NewGroupSheet'
import { useGroupsMenuSeen } from '@/hooks/useGroupsMenuSeen'

/**
 * The write button of a tab's native header: New transaction or New group (docs/transaction-groups.md
 * §4). A hook because Stack.Toolbar reads its children by type, so the menu has to be its direct
 * child; the sheet goes at the screen's root.
 *
 * The button is badged until something has been picked from it once. The native menu doesn't say when
 * it opens, only when an item is chosen.
 */
export function useWriteMenu() {
  const { openNewManual, openGroup } = useTransactionEditorActions()
  const [newGroupOpen, setNewGroupOpen] = useState(false)
  const { seen, markSeen } = useGroupsMenuSeen()
  const choose = (action: () => void) => () => {
    if (!seen) markSeen()
    action()
  }
  return {
    menu: (
      <Stack.Toolbar.Menu icon="square.and.pencil" accessibilityLabel={seen ? 'Create' : 'Create, new: groups'}>
        {seen ? null : <Stack.Toolbar.Badge>New</Stack.Toolbar.Badge>}
        <Stack.Toolbar.MenuAction icon="square.and.pencil" onPress={choose(openNewManual)}>
          New transaction
        </Stack.Toolbar.MenuAction>
        <Stack.Toolbar.MenuAction
          icon="square.stack"
          subtitle="Keep a trip's spending and paybacks together"
          onPress={choose(() => setNewGroupOpen(true))}
        >
          New group
        </Stack.Toolbar.MenuAction>
      </Stack.Toolbar.Menu>
    ),
    sheet: (
      <NewGroupSheet
        visible={newGroupOpen}
        onClose={() => setNewGroupOpen(false)}
        onCreated={(groupId) => {
          setNewGroupOpen(false)
          openGroup(groupId)
        }}
      />
    ),
  }
}
