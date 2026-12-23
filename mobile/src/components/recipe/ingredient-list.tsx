import { View } from 'react-native'

import { IngredientRow } from './ingredient-row'

import type { IngredientRowProps } from './ingredient-row'

type Ingredient = Pick<IngredientRowProps, 'caption' | 'name' | 'quantity' | 'tone' | 'unit'>

type IngredientListProps = {
  readonly ingredients: Ingredient[];
  readonly testID?: string;
}

const IngredientList = ({ testID, ingredients }: IngredientListProps) => {
  return (
    <View testID={testID}>
      {
        ingredients.map((ingredient, index) => {
          return (
            <IngredientRow
              // eslint-disable-next-line @eslint-react/no-array-index-key -- Displayed ingredients are never reordered and may repeat an ingredient: their position identifies them
              key={index}
              {...ingredient}
              showDivider={index < ingredients.length - 1}
            />
          )
        })
      }
    </View>
  )
}

export { IngredientList }
export type { Ingredient, IngredientListProps }
