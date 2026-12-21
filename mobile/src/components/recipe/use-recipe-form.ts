import { useState } from 'react'

import { countErrors, firstErrorSection, toFormData, toFormValues, validate } from './recipe-form'

import type { RecipeFormData, RecipeFormErrors, RecipeFormValues } from './recipe-form'

const NO_ERRORS: RecipeFormErrors = { difficulty: false, dishType: false, quantities: [], title: false, units: [] }

/** The values of the recipe form, and their errors once a submit was tried. */
export const useRecipeForm = (initialValues?: RecipeFormData) => {
  const [initial] = useState(() => {
    return toFormValues(initialValues)
  })
  const [values, setValues] = useState(initial)
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const errors = hasSubmitted ? validate(values) : NO_ERRORS

  return {
    errorCount: countErrors(errors),
    errors,
    firstErrorSection: firstErrorSection(errors),
    hasChanged: JSON.stringify(values) !== JSON.stringify(initial),
    values,
    submit: (onValid?: (formData: RecipeFormData) => void) => {
      setHasSubmitted(true)

      if (countErrors(validate(values)) === 0) {
        onValid?.(toFormData(values))
      }
    },
    update: <Key extends keyof RecipeFormValues>(key: Key, value: RecipeFormValues[Key]) => {
      setValues((current) => {
        return { ...current, [key]: value }
      })
    },
  }
}
