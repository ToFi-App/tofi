import { useState } from 'react'
import { router, useLocalSearchParams } from 'expo-router'
import { Alert, View } from 'react-native'
import { useCategories } from '@/hooks/useCategories'
import { usePlaidCategoryMappings } from '@/hooks/usePlaidCategoryMappings'
import { CategoryDetails } from '@/components/categories/CategoryDetails'
import { CategoryForm } from '@/components/categories/CategoryForm'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { PFC_TAXONOMY } from '@/constants/plaid'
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
  const [error, setError] = useState<string | null>(null)
  const categories = useCategories()
  const mappings = usePlaidCategoryMappings()

  // Kept from the moment Delete is pressed: the list drops the category at once, and without this the
  // page would turn into the "new category" form while it slides away.
  const [deleted, setDeleted] = useState<Category | undefined>(undefined)

  const category = deleted ?? (id ? categories.data?.find((c) => c.id === id) : undefined)

  async function handleSave(input: { name: string; color: string; icon: string; selectedCodes: Set<string> }) {
    const { selectedCodes, ...fields } = input
    if (category) {
      haptics.success()
      router.back()
      void saveInBackground("Couldn't save this category", [
        async () => {
          await categories.update({ id: category.id, ...fields })
          await saveMappings(category.id, selectedCodes)
        },
      ])
      return
    }
    // A new one waits for the server, whose id everything else about it needs.
    setError(null)
    try {
      const created = await categories.create(fields)
      await saveMappings(created.id, selectedCodes)
      haptics.success()
      router.back()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this category.')
    }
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
            void saveInBackground(`Couldn't delete "${category.name}"`, [() => categories.delete({ id: category.id })])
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
      <View className="px-5 pt-2">{error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}</View>
      <CategoryForm
        category={category}
        mappings={mappings.data ?? []}
        isSaving={categories.isCreating}
        onSave={handleSave}
        onDelete={category ? handleDelete : undefined}
      />
    </View>
  )
}
