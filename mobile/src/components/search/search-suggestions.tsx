import { ContentSection, spacing } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { ScrollView, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { SuggestionRow } from './suggestion-row'
import { wordStartRange } from './word-start-range'

import type { FilterIngredient } from './recipe-filters'
import type { SuggestionRowProps } from './suggestion-row'

type SearchSuggestionsProps = {
  readonly categories: Array<{ id: string; label: string; }>;
  readonly ingredients: FilterIngredient[];

  /** The text typed, in bold in each suggestion. */
  readonly query: string;
  readonly recipes: Array<{ id: string; title: string; }>;
  readonly onCategoryPress?: (id: string) => void;

  readonly onIngredientPress?: (ingredient: FilterIngredient) => void;
  readonly onRecipePress?: (id: string) => void;
}

type SuggestionGroupProps = {
  readonly rows: Array<SuggestionRowProps & { key: string; }>;
  readonly title: string;
}

/** The suggestions while typing: recipes, recipes with an ingredient, and categories, each group hidden when empty. */
const SearchSuggestions = ({ categories, ingredients, onCategoryPress, onIngredientPress, onRecipePress, query, recipes }: SearchSuggestionsProps) => {
  const { i18n, t } = useLingui()

  return (
    <ScrollView contentContainerStyle={styles.groups} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <SuggestionGroup
        rows={
          recipes.map(({ id, title }) => {
            return {
              highlight: wordStartRange(title, query),
              key: id,
              label: title,
              onPress: onRecipePress && (() => {
                onRecipePress(id)
              }),
            }
          })
        }
        title={t`Recettes`}
      />
      <SuggestionGroup
        rows={
          ingredients.map((ingredient) => {
            const name = `${ingredient.name.charAt(0).toLocaleLowerCase(i18n.locale)}${ingredient.name.slice(1)}`
            const label = t`Recettes avec ${name}`
            const range = wordStartRange(name, query)
            const offset = label.lastIndexOf(name)

            return {
              highlight: range && { end: range.end + offset, start: range.start + offset },
              icon: 'shoppingBasket' as const,
              key: ingredient.id,
              label,
              onPress: onIngredientPress && (() => {
                onIngredientPress(ingredient)
              }),
            }
          })
        }
        title={t`Ingrédients`}
      />
      <SuggestionGroup
        rows={
          categories.map(({ id, label }) => {
            return {
              highlight: wordStartRange(label, query),
              key: id,
              label,
              onPress: onCategoryPress && (() => {
                onCategoryPress(id)
              }),
            }
          })
        }
        title={t`Catégories`}
      />
    </ScrollView>
  )
}

const SuggestionGroup = ({ rows, title }: SuggestionGroupProps) => {
  return rows.length > 0 && (
    <ContentSection title={title}>
      <View>
        {
          rows.map(({ key, ...row }) => {
            return <SuggestionRow key={key} {...row} />
          })
        }
      </View>
    </ContentSection>
  )
}

const styles = StyleSheet.create({
  groups: {
    gap: spacing['6'],
  },
})

export { SearchSuggestions }
export type { SearchSuggestionsProps }
