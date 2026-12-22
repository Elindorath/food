import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { RecipeFormScreen } from '@/screens/recipe-form-screen/recipe-form-screen'
import { isRetryable } from '@/services/api/is-retryable'
import { useDishTypes } from '@/services/api/use-dish-types'
import { useIngredientOptions } from '@/services/api/use-ingredient-options'
import { useUnits } from '@/services/api/use-units'

import { useNewIngredient } from '../new-ingredient/new-ingredient'

import type { RecipeFormScreenProps } from '@/screens/recipe-form-screen/recipe-form-screen'

type RecipeFormProps = Pick<RecipeFormScreenProps, 'initialValues' | 'isSubmitting' | 'onClose' | 'onSubmit'> & {
  readonly submitError: Error | null;
}

/** The form, with the units, dish types and ingredients it offers, the ingredient it creates, and the error its last sending failed with. */
export const RecipeForm = ({ submitError, ...props }: RecipeFormProps) => {
  const { t } = useLingui()
  const [ingredientQuery, setIngredientQuery] = useState('')
  const units = useUnits()
  const dishTypes = useDishTypes()
  const ingredientOptions = useIngredientOptions(ingredientQuery)
  const ingredientSheet = useNewIngredient()
  const errorMessage = (submitError !== null && isRetryable(submitError))
    ? t`Enregistrement impossible. Vérifiez la connexion et réessayez.`
    : t`La recette n'a pas pu être enregistrée.`

  return (
    <>
      <RecipeFormScreen
        {...props}
        dishTypes={dishTypes.data}
        ingredientOptions={ingredientOptions}
        onCreateIngredient={
          (name, add) => {
            ingredientSheet.open(name, add)
          }
        }
        onIngredientQueryChange={setIngredientQuery}
        submitError={submitError === null ? undefined : errorMessage}
        units={units.data}
      />
      {ingredientSheet.sheet}
    </>
  )
}
