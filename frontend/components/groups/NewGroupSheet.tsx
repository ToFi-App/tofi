import { useEffect, useState } from 'react'
import { reportError } from '@/lib/observability/log'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { BottomSheet, useSheetScroll } from '@/components/ui/BottomSheet'
import { SheetHeader } from '@/components/ui/SheetHeader'
import { TextField } from '@/components/ui/TextField'
import { Button } from '@/components/ui/Button'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { useTransactionGroups } from '@/hooks/useTransactionGroups'
import { GROUP_PALETTE, nextGroupColor } from '@/lib/groups/groups'
import { haptics } from '@/lib/ui/haptics'
import { colors } from '@/constants/theme'

const SWATCH = 32

/**
 * "New group" from the Calendar's "+" menu: a name and a colour. The colour starts on one picked for
 * the user (nextGroupColor), so starting a group is still one field and one tap; the swatches are
 * there for anyone who wants the group's pill in a colour of their own. On create it hands back the
 * new id, and the caller opens that group's sheet on its empty state, whose one action is adding
 * transactions.
 */
export function NewGroupSheet({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: (groupId: string) => void }) {
  const sheetScroll = useSheetScroll()
  const groups = useTransactionGroups()
  const [name, setName] = useState('')
  const [color, setColor] = useState(() => nextGroupColor(groups.groups))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (visible) {
      setName('')
      setColor(nextGroupColor(groups.groups))
      setError(null)
    }
    // Seeded on open only: re-seeding when the groups list refetches would undo the user's pick.
  }, [visible])

  const trimmed = name.trim()

  async function create() {
    if (!trimmed) return
    setError(null)
    try {
      const group = await groups.create({ name: trimmed, color, icon: null })
      haptics.success()
      onCreated(group.id)
    } catch (err) {
      reportError('group-create', err)
      setError("Couldn't create the group. Try again.")
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} contentScroll={sheetScroll}>
      <SheetHeader title="New group" onClose={onClose} />
      <View className="gap-4 px-5 pb-8">
        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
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
        <View className="gap-2">
          <Text className="font-sansMed text-sm text-textSecondary">Colour</Text>
          <View className="flex-row justify-between" accessibilityRole="radiogroup">
            {GROUP_PALETTE.map((swatch) => {
              const selected = swatch === color
              return (
                <Pressable
                  key={swatch}
                  onPress={() => {
                    if (!selected) haptics.select()
                    setColor(swatch)
                  }}
                  hitSlop={4}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Colour ${GROUP_PALETTE.indexOf(swatch) + 1} of ${GROUP_PALETTE.length}`}
                  // A ring in the swatch's own colour around a white gap: reads as "this one" without
                  // a second colour competing with the choice. The ring is always laid out (clear when
                  // unselected), so picking one never shifts its neighbours.
                  className="items-center justify-center rounded-full"
                  style={{ width: SWATCH + 6, height: SWATCH + 6, borderWidth: 2, borderColor: selected ? swatch : 'transparent' }}
                >
                  <View
                    className="items-center justify-center rounded-full"
                    style={{ width: SWATCH - 2, height: SWATCH - 2, backgroundColor: swatch }}
                  >
                    {selected ? <Ionicons name="checkmark" size={16} color={colors.textInverse} /> : null}
                  </View>
                </Pressable>
              )
            })}
          </View>
        </View>
        <Button label="Create group" onPress={() => void create()} disabled={!trimmed} loading={groups.isSaving} />
      </View>
    </BottomSheet>
  )
}
