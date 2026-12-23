import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { RecipeFormScreen } from '@/screens/recipe-form-screen/recipe-form-screen'
import { isRetryable } from '@/services/api/is-retryable'
import { UnusablePhotoError } from '@/services/api/send-photo'
import { useDishTypes } from '@/services/api/use-dish-types'
import { useIngredientOptions } from '@/services/api/use-ingredient-options'
import { useUnits } from '@/services/api/use-units'

import { useNewIngredient } from '../new-ingredient/new-ingredient'

import { usePhotoSource } from './use-photo-source'

import type { RecipeFormScreenProps } from '@/screens/recipe-form-screen/recipe-form-screen'

type RecipeFormProps = Pick<RecipeFormScreenProps, 'initialValues' | 'isSubmitting' | 'onClose' | 'onSubmit'> & {
  readonly submitError: Error | null;
}

/** The form, with the units, dish types and ingredients it offers, the ingredient it creates, the photo it takes, and the error its last sending failed with. */
export const RecipeForm = ({ submitError, ...props }: RecipeFormProps) => {
  const { t } = useLingui()
  const [ingredientQuery, setIngredientQuery] = useState('')
  const units = useUnits()
  const dishTypes = useDishTypes()
  const ingredientOptions = useIngredientOptions(ingredientQuery)
  const ingredientSheet = useNewIngredient()
  const photoSource = usePhotoSource()

  const errorMessage = (error: Error) => {
    if (error instanceof UnusablePhotoError) {
      return t`La photo n’a pas pu être envoyée. Choisissez-en une autre.`
    }

    return isRetryable(error) ? t`Enregistrement impossible. Vérifiez la connexion et réessayez.` : t`La recette n'a pas pu être enregistrée.`
  }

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
        onPickPhoto={photoSource.open}
        submitError={submitError === null ? undefined : errorMessage(submitError)}
        units={units.data}
      />
      {ingredientSheet.sheet}
      {photoSource.sheet}
    </>
  )
}
