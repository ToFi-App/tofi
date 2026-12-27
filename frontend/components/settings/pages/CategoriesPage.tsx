import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { Pressable, Text, View } from 'react-native'
import { colors } from '@/constants/theme'
import { useCategories } from '@/hooks/useCategories'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import { SettingsGroup } from '@/components/settings/SettingsBlocks'
import { SettingsPage } from '@/components/settings/SettingsPage'

/** Every category, one group card. Each opens the editor, and the plus adds one. */
export function CategoriesPage() {
  const categories = useCategories()

  return (
    <SettingsPage
      title="Categories"
      add={{ label: 'Add category', onPress: () => router.push({ pathname: '/(tabs)/settings/category-form' }) }}
      isLoading={categories.isLoading}
    >
      {categories.error ? <ErrorBanner message="Could not load categories." /> : null}

      <SettingsGroup>
        {(categories.data ?? []).map((category) => (
          <Pressable
            key={category.id}
            onPress={() => router.push({ pathname: '/(tabs)/settings/category-form', params: { id: category.id } })}
            accessibilityRole="button"
            className="flex-row items-center gap-3 px-4 py-3 active:bg-surfaceRaised"
          >
            <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: `${category.color}30` }}>
              <CategoryIcon icon={category.icon} size={16} color={category.color} />
            </View>
            <Text className="flex-1 font-sansMed text-base text-textPrimary">{category.name}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>
        ))}
      </SettingsGroup>
    </SettingsPage>
  )
}
