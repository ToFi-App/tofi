import { useEffect, useState } from 'react'
import { reportError } from '@/lib/observability/log'
import { Text, TextInput, View } from 'react-native'
import { BottomSheet, useSheetScroll } from '@/components/ui/BottomSheet'
import { SheetHeader } from '@/components/ui/SheetHeader'
import { TextField } from '@/components/ui/TextField'
import { Button } from '@/components/ui/Button'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { useTransactionGroups } from '@/hooks/useTransactionGroups'
import { nextGroupColor } from '@/lib/groups/groups'
import { ColorSwatches } from './ColorSwatches'
import { GROUP_EMOJI_FLAG, GroupEmojiCircle } from './GroupEmojiCircle'
import { useFeatureFlag } from '@/lib/featureFlags/useFeatureFlag'
import { haptics } from '@/lib/ui/haptics'
import { colors, fontFamily, fontSize } from '@/constants/theme'

/**
 * "New group" from the Calendar's "+" menu: a name, a colour and an emoji. With the `group-emoji`
 * flag off it's the plain form — a "New group" header, a Name box and the colours — and no emoji is
 * saved. With it on, it's laid out like the group it will become: its name as the sheet's title (a faded "New group" until something is typed), its
 * emoji in a circle of its colour beneath, and the colours below that. The colour starts on one
 * picked for the user (nextGroupColor) and the emoji on none, so starting a group is still one field
 * and one tap; the swatches and emoji are there for anyone who wants the group to look like itself. On create it hands back the
 * new id, and the caller opens that group's sheet on its empty state, whose one action is adding
 * transactions.
 */
export function NewGroupSheet({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: (groupId: string) => void }) {
  const sheetScroll = useSheetScroll()
  const groups = useTransactionGroups()
  const [name, setName] = useState('')
  const [color, setColor] = useState(() => nextGroupColor(groups.groups))
  const [icon, setIcon] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const emojiEnabled = useFeatureFlag(GROUP_EMOJI_FLAG)

  useEffect(() => {
    if (visible) {
      setName('')
      setColor(nextGroupColor(groups.groups))
      setIcon(null)
      setError(null)
    }
    // Seeded on open only: re-seeding when the groups list refetches would undo the user's pick.
  }, [visible])

  const trimmed = name.trim()

  async function create() {
    if (!trimmed) return
    setError(null)
    try {
      const group = await groups.create({ name: trimmed, color, icon: emojiEnabled ? icon : null })
      haptics.success()
      onCreated(group.id)
    } catch (err) {
      reportError('group-create', err)
      setError("Couldn't create the group. Try again.")
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} contentScroll={sheetScroll}>
      {/* With emoji on there's no title in the header: the name below is the title, reading "New
          group" until it's typed. */}
      <SheetHeader title={emojiEnabled ? '' : 'New group'} onClose={onClose} />
      <View className="gap-4 px-5 pb-8">
        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
        {emojiEnabled ? (
          <>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="New group"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Group name"
              maxLength={60}
              returnKeyType="done"
              onSubmitEditing={() => void create()}
              style={{ fontFamily: fontFamily.display, fontSize: fontSize.xl, color: colors.textPrimary, paddingVertical: 4, textAlign: 'center' }}
            />
            <GroupEmojiCircle value={icon} color={color} onChange={setIcon} />
          </>
        ) : (
          <TextField
            label="Name"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Tahoe ski trip"
            autoFocus
            maxLength={60}
            returnKeyType="done"
            onSubmitEditing={() => void create()}
          />
        )}
        <View className="gap-2">
          <Text className="font-sansMed text-sm text-textSecondary">Colour</Text>
          <ColorSwatches value={color} onChange={setColor} />
        </View>
        <Button label="Create group" onPress={() => void create()} disabled={!trimmed} loading={groups.isSaving} />
      </View>
    </BottomSheet>
  )
}
