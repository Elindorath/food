import { ContentSection, spacing, Tag } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import type { RecipeFormCategory } from './recipe-form'

export type RecipeCategoryPickerProps = {
  readonly categories: RecipeFormCategory[];
  readonly onChange: (ids: string[]) => void;
  readonly selectedIds: string[];
}

/** The categories of a recipe, as tags to toggle; nothing without categories. */
export const RecipeCategoryPicker = ({ categories, onChange, selectedIds }: RecipeCategoryPickerProps) => {
  const { t } = useLingui()

  if (categories.length === 0) {
    return null
  }

  return (
    <ContentSection title={t`Catégories`}>
      <View style={styles.categories}>
        {
          categories.map((category) => {
            const isSelected = selectedIds.includes(category.id)

            return (
              <Tag
                key={category.id}
                onPress={
                  () => {
                    onChange(isSelected
                      ? selectedIds.filter((id) => {
                          return id !== category.id
                        })
                      : [...selectedIds, category.id])
                  }
                }
                selected={isSelected}
              >
                {category.label}
              </Tag>
            )
          })
        }
      </View>
    </ContentSection>
  )
}

const styles = StyleSheet.create({
  categories: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['2'],
  },
})
