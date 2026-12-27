import { useState } from 'react'
import { router, useLocalSearchParams } from 'expo-router'
import { Alert, View } from 'react-native'
import { useCategories } from '@/hooks/useCategories'
import { usePlaidCategoryMappings } from '@/hooks/usePlaidCategoryMappings'
import { CategoryDetails } from '@/components/categories/CategoryDetails'
import { CategoryForm } from '@/components/categories/CategoryForm'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { PFC_TAXONOMY } from '@/constants/plaid'
import { newId } from '@/lib/api/newId'
import type { Category } from '@/types/domain'
import { haptics } from '@/lib/ui/haptics'
import { saveInBackground } from '@/lib/ui/saveInBackground'

function primaryForCode(detailedCode: string): string {
  const group = PFC_TAXONOMY.find((g) => g.detailedCodes.includes(detailedCode))
  if (!group) throw new Error(`Unknown PFC code: ${detailedCode}`)
  return group.primary
}

export default function CategoryFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const categories = useCategories()
  const mappings = usePlaidCategoryMappings()

  // Kept from the moment Delete is pressed: the list drops the category at once, and without this the
  // page would turn into the "new category" form while it slides away.
  const [deleted, setDeleted] = useState<Category | undefined>(undefined)

  const category = deleted ?? (id ? categories.data?.find((c) => c.id === id) : undefined)

  // Set by the first press of Save: a second one while the page slides away would make a second category.
  const [isSaved, setIsSaved] = useState(false)

  function handleSave(input: { name: string; color: string; icon: string; selectedCodes: Set<string> }) {
    const { selectedCodes, ...fields } = input
    const saved = { id: category?.id ?? newId(), ...fields }
    setIsSaved(true)
    haptics.success()
    router.back()
    void saveInBackground("Couldn't save this category", [
      async () => {
        await (category ? categories.update(saved) : categories.create(saved))
        await saveMappings(saved.id, selectedCodes)
      },
    ])
  }

  async function saveMappings(categoryId: string, selectedCodes: Set<string>) {
    const existingCodes = new Set(
      (mappings.data ?? [])
        .filter((m) => m.categoryId === categoryId && m.plaidPfcDetailed)
        .map((m) => m.plaidPfcDetailed as string),
    )

    for (const code of selectedCodes) {
      if (!existingCodes.has(code)) {
        await mappings.create({ plaidPfcPrimary: primaryForCode(code), plaidPfcDetailed: code, categoryId })
      }
    }
    for (const existingMapping of mappings.data ?? []) {
      if (
        existingMapping.categoryId === categoryId &&
        existingMapping.plaidPfcDetailed &&
        !selectedCodes.has(existingMapping.plaidPfcDetailed)
      ) {
        await mappings.delete({ id: existingMapping.id })
      }
    }
  }

  function handleDelete() {
    if (!category) return
    haptics.warn()
    Alert.alert(
      `Delete "${category.name}"?`,
      'Transactions you put in this category will become uncategorized, and its budget will be deleted. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setDeleted(category)
            router.back()
            void saveInBackground(`Couldn't delete "${category.name}"`, [() => categories.delete(category)])
          },
        },
      ],
    )
  }

  // CategoryForm seeds its name/color/icon/selectedCodes state from props with once-only
  // useState initializers, so it must never mount before both queries have resolved —
  // otherwise an edit would open with empty PFC codes and Save would wipe real mappings.
  if (categories.isLoading || mappings.isLoading) return <LoadingScreen />

  // Built-in categories are fixed, so they get a read-only screen rather than a form whose Save
  // and Delete the server would reject anyway.
  if (category?.isDefault) {
    return (
      <View style={{ flex: 1 }}>
        <CategoryDetails category={category} mappings={mappings.data ?? []} />
      </View>
    )
  }

  return (
    <View style={{ flex: 1 }}>
      <CategoryForm
        category={category}
        mappings={mappings.data ?? []}
        isSaving={isSaved}
        onSave={handleSave}
        onDelete={category ? handleDelete : undefined}
      />
    </View>
  )
}
