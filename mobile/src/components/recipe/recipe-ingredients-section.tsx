import { Disclosure, spacing } from '@food/design-system'
import { msg, ph, plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { IngredientChecklist } from './ingredient-checklist'
import { IngredientList } from './ingredient-list'

import type { I18n } from '@lingui/core'

import type { Ingredient } from './ingredient-list'

export type RecipeIngredientsSectionProps = {

  /** Positions of the checked ingredients. */
  readonly checked: number[];
  readonly ingredients: Ingredient[];

  /** Turns the ingredients into a checklist. */
  readonly isCooking: boolean;
  readonly onToggle?: (index: number) => void;
}

/** The ingredients of a recipe, as a list or, while cooking, as a checklist. */
export const RecipeIngredientsSection = ({ checked, ingredients, isCooking, onToggle }: RecipeIngredientsSectionProps) => {
  const { i18n, t } = useLingui()

  return (
    <View style={styles.ingredients}>
      <Disclosure
        level="h4"
        summary={
          isCooking
            ? t`${ph({ ready: checked.length })} / ${ph({ total: ingredients.length })} prêts`
            : formatIngredientCount(i18n, ingredients.length)
        }
        title={t`Ingrédients`}
        defaultExpanded
      >
        {
          isCooking
            ? <IngredientChecklist checked={checked} ingredients={ingredients} onToggle={onToggle} />
            : <IngredientList ingredients={ingredients} />
        }
      </Disclosure>
    </View>
  )
}

const formatIngredientCount = (i18n: I18n, count: number) => {
  return i18n._(msg`${plural(count, { one: '# ingrédient', other: '# ingrédients' })}`)
}

const styles = StyleSheet.create({
  ingredients: {
    paddingHorizontal: spacing['4'],
  },
})
