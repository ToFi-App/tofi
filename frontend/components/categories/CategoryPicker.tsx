import { Pressable, ScrollView, Text } from 'react-native'
import { hexToRgba } from '@/constants/theme'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import type { Category } from '@/types/domain'
import { haptics } from '@/lib/ui/haptics'

interface CategoryPickerProps {
  categories: Category[]
  selectedCategoryId: string | null
  onSelect: (categoryId: string) => void
  /** Inside a card padded by 16: runs to the card's edges, starting in line with what's over it. */
  isInCard?: boolean
}

export function CategoryPicker({ categories, selectedCategoryId, onSelect, isInCard = false }: CategoryPickerProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className={isInCard ? '-mx-4' : undefined} contentContainerClassName={isInCard ? 'gap-2 px-4' : 'gap-3'}>
      {categories.map((category) => {
        const isSelected = category.id === selectedCategoryId
        return (
          <Pressable
            key={category.id}
            onPress={() => {
              if (!isSelected) haptics.select()
              onSelect(category.id)
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            className="w-20 items-center gap-2 rounded-md p-3"
            style={{
              backgroundColor: hexToRgba(category.color, isSelected ? 0.28 : 0.16),
              borderWidth: isSelected ? 2 : 0,
              borderColor: category.color,
            }}
          >
            <CategoryIcon icon={category.icon} size={22} color={category.color} />
            <Text className="text-center font-sansMed text-xs text-textPrimary" numberOfLines={1}>
              {category.name}
            </Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}
