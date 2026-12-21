import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { RecipeFormScreen } from '@/screens/recipe-form-screen/recipe-form-screen'
import { ResponseError } from '@/services/api/gen/.kubb/client'
import { useCategories } from '@/services/api/use-categories'
import { useIngredientOptions } from '@/services/api/use-ingredient-options'
import { useRecipeCreation } from '@/services/api/use-recipe-creation'
import { useUnits } from '@/services/api/use-units'

import type { RootStackParameterList } from '../types'

import type { I18n } from '@lingui/core'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

const HTTP_INTERNAL_SERVER_ERROR = 500

/** A 4xx won't pass by sending again; anything else may. */
const describeSubmitError = (i18n: I18n, error: Error) => {
  return i18n._(
    (ResponseError.is(error) && error.status < HTTP_INTERNAL_SERVER_ERROR)
      ? msg`La recette n'a pas pu être enregistrée.`
      : msg`Enregistrement impossible. Vérifiez la connexion et réessayez.`,
  )
}

// Native modal above the root provider's host: its sheets need their own provider.
const RecipeFormRoute = ({ navigation }: NativeStackScreenProps<RootStackParameterList, 'recipeForm'>) => {
  const { i18n } = useLingui()
  const [ingredientQuery, setIngredientQuery] = useState('')
  const units = useUnits()
  const categories = useCategories()
  const ingredientOptions = useIngredientOptions(ingredientQuery)
  const recipeCreation = useRecipeCreation(() => {
    navigation.goBack()
  })
  const submitError = recipeCreation.error === null ? undefined : describeSubmitError(i18n, recipeCreation.error)

  return (
    <BottomSheetModalProvider>
      <RecipeFormScreen
        categories={categories.data}
        ingredientOptions={ingredientOptions}
        isSubmitting={recipeCreation.isPending}
        onClose={
          () => {
            navigation.goBack()
          }
        }
        onIngredientQueryChange={setIngredientQuery}
        onSubmit={recipeCreation.create}
        submitError={submitError}
        units={units.data}
      />
    </BottomSheetModalProvider>
  )
}

export { RecipeFormRoute }
