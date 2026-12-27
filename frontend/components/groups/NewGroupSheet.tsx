import { useEffect, useState } from 'react'
import { Text, TextInput, View } from 'react-native'
import { BottomSheet, useSheetScroll } from '@/components/ui/BottomSheet'
import { SheetHeader } from '@/components/ui/SheetHeader'
import { Button } from '@/components/ui/Button'
import { useTransactionGroups } from '@/hooks/useTransactionGroups'
import { newId } from '@/lib/api/newId'
import { nextGroupColor } from '@/lib/groups/groups'
import { ColorSwatches } from './ColorSwatches'
import { GroupEmojiCircle } from './GroupEmojiCircle'
import { haptics } from '@/lib/ui/haptics'
import { saveInBackground } from '@/lib/ui/saveInBackground'
import { colors, fontFamily, fontSize } from '@/constants/theme'

/**
 * "New group" from the Calendar's "+" menu: a name, a colour and an emoji, laid out like the group
 * it will become: its name as the sheet's title (a faded "New group" until something is typed), its
 * emoji in a circle of its colour beneath, and the colours below that. The colour starts on one
 * picked for the user (nextGroupColor) and the emoji on none, so starting a group is still one field
 * and one tap. On create it hands back the new id without waiting for the save, and the caller opens
 * that group's sheet on its empty state, whose one action is adding transactions.
 */
export function NewGroupSheet({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: (groupId: string) => void }) {
  const sheetScroll = useSheetScroll()
  const groups = useTransactionGroups()
  const [name, setName] = useState('')
  const [color, setColor] = useState(() => nextGroupColor(groups.groups))
  const [icon, setIcon] = useState<string | null>(null)

  useEffect(() => {
    if (visible) {
      setName('')
      setColor(nextGroupColor(groups.groups))
      setIcon(null)
    }
    // Seeded on open only: re-seeding when the groups list refetches would undo the user's pick.
  }, [visible])

  const trimmed = name.trim()

  function create() {
    // Not visible: a second tap while the sheet slides away, which would make a second group.
    if (!trimmed || !visible) return
    const group = { id: newId(), name: trimmed, color, icon }
    haptics.success()
    void saveInBackground("Couldn't create the group", [() => groups.create(group)])
    onCreated(group.id)
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} contentScroll={sheetScroll}>
      {/* No title in the header: the name below is the title, reading "New group" until it's typed. */}
      <SheetHeader title="" onClose={onClose} />
      <View className="gap-4 px-5 pb-8">
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="New group"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Group name"
          maxLength={60}
          returnKeyType="done"
          onSubmitEditing={create}
          style={{ fontFamily: fontFamily.display, fontSize: fontSize.xl, color: colors.textPrimary, paddingVertical: 4, textAlign: 'center' }}
        />
        <GroupEmojiCircle value={icon} color={color} onChange={setIcon} />
        <View className="gap-2">
          <Text className="font-sansMed text-sm text-textSecondary">Colour</Text>
          <ColorSwatches value={color} onChange={setColor} />
        </View>
        <Button label="Create group" onPress={create} disabled={!trimmed} />
      </View>
    </BottomSheet>
  )
}
