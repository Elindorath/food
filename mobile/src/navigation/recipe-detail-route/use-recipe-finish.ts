import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { isRetryable } from '@/services/api/is-retryable'
import { useStockConsumption } from '@/services/api/use-stock-consumption'

import type { ScreenToast } from '@/components/floating-toast'
import type { UsedIngredient } from '@/components/recipe/finished-recipe'

type StockConsumption = ReturnType<typeof useStockConsumption>

const UNDO_DURATION = 5_000

const NO_INGREDIENTS: UsedIngredient[] = []

/**
 * « Terminer » reads what cooking took from the stock and asks in « Recette terminée », or calls onFinished at once when
 * the stock holds none of the ingredients. The stock update ends in a Toast whose « Annuler » gives the stock back.
 */
export const useRecipeFinish = (recipeId: string, onFinished: () => void) => {
  const consumption = useStockConsumption(recipeId)
  const [usedIngredients, setUsedIngredients] = useState(NO_INGREDIENTS)
  const [consumedId, setConsumedId] = useState<string>()
  const toast = useFinishToast(consumption, consumedId, () => {
    setConsumedId(undefined)
  })

  return {
    isReading: consumption.isReading,
    toast,
    usedIngredients,
    dismissSheet: () => {
      setUsedIngredients(NO_INGREDIENTS)
    },
    dismissToast: () => {
      consumption.dismissErrors()
      setConsumedId(undefined)
    },
    finish: (servings: number) => {
      consumption.dismissErrors()
      setConsumedId(undefined)
      consumption.read(servings, (ingredients) => {
        if (ingredients.length === 0) {
          onFinished()
        } else {
          setUsedIngredients(ingredients)
        }
      })
    },

    /** Finishes cooking and takes `ingredients` from the stock; none, nothing is sent. */
    updateStock: (ingredients: UsedIngredient[]) => {
      setUsedIngredients(NO_INGREDIENTS)
      onFinished()

      if (ingredients.length > 0) {
        consumption.consume(ingredients, setConsumedId)
      }
    },
  }
}

/** @param retry - Shown when the request may succeed once sent again, e.g. offline. */
const errorToast = (error: Error, failure: string, retry: string): ScreenToast => {
  return { message: isRetryable(error) ? retry : failure, variant: 'error' }
}

/** « Stock mis à jour » with « Annuler », which gives back `consumedId` then calls onUndone; or why a step failed. */
const useFinishToast = (consumption: StockConsumption, consumedId: string | undefined, onUndone: () => void): ScreenToast | undefined => {
  const { t } = useLingui()

  if (consumption.readError !== null) {
    return errorToast(consumption.readError, t`Le stock n'a pas pu être lu.`, t`Le stock n'a pas pu être lu. Vérifiez la connexion et réessayez.`)
  }

  if (consumption.consumeError !== null) {
    return errorToast(
      consumption.consumeError,
      t`Le stock n'a pas pu être mis à jour.`,
      t`Le stock n'a pas pu être mis à jour. Vérifiez la connexion et réessayez.`,
    )
  }

  if (consumption.cancelError !== null) {
    return errorToast(consumption.cancelError, t`Le retrait n'a pas pu être annulé.`, t`Le retrait n'a pas pu être annulé. Vérifiez la connexion et réessayez.`)
  }

  if (consumedId === undefined) {
    return undefined
  }

  return {
    action: {
      label: t`Annuler`,
      onPress: () => {
        consumption.cancel(consumedId)
        onUndone()
      },
    },
    duration: UNDO_DURATION,
    message: t`Stock mis à jour`,
    variant: 'success',
  }
}
