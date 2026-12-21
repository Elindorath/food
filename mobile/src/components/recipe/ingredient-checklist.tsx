import { ChecklistItem } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'

import { formatQuantity } from '@/utils/formatters'

import type { Ingredient } from './ingredient-list'

export type IngredientChecklistProps = {

  /** Positions of the checked ingredients. */
  readonly checked: number[];
  readonly ingredients: Ingredient[];
  readonly onToggle?: (index: number) => void;
  readonly testID?: string;
}

export const IngredientChecklist = ({ testID, checked, ingredients, onToggle }: IngredientChecklistProps) => {
  const { i18n } = useLingui()

  return (
    <View testID={testID}>
      {
        ingredients.map((ingredient, index) => {
          return (
            <ChecklistItem
              caption={`${typeof ingredient.quantity === 'number' ? formatQuantity(i18n, ingredient.quantity) : ingredient.quantity} ${ingredient.unit}`}
              checked={checked.includes(index)}
              // eslint-disable-next-line @eslint-react/no-array-index-key -- Displayed ingredients are never reordered and may repeat an ingredient: their position identifies them
              key={index}
              onChange={
                () => {
                  return onToggle?.(index)
                }
              }
            >
              {ingredient.name}
            </ChecklistItem>
          )
        })
      }
    </View>
  )
}
