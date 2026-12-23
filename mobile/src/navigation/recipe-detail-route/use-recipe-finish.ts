import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { isRetryable } from '@/services/api/is-retryable'
import { useStockConsumption } from '@/services/api/use-stock-consumption'
import { useUnits } from '@/services/api/use-units'

import type { I18n } from '@lingui/core'

import type { ScreenToast } from '@/components/floating-toast'
import type { FinishChoice, FinishedRecipe } from '@/components/recipe/finished-recipe'
import type { ReviewChange } from '@/components/recipe/reviews'

type Finishing = {
  onFinished: () => void;
  onReview: (change: ReviewChange) => void;

  /** The review the user has already, which « Recette terminée » starts from. */
  review: ReviewChange;
}

/** What « Valider » sent; the Toast says it once the stock, if any, is taken. */
type Sent = {
  isReviewed: boolean;
  isStockTaken: boolean;

  /** Once the stock is taken. */
  consumedId?: string;
}

type StockConsumption = ReturnType<typeof useStockConsumption>

const UNDO_DURATION = 5_000

/**
 * « Terminer » reads what cooking took from the stock and opens « Recette terminée », which asks for a review and, when
 * the stock holds some of the ingredients, what to take from it. « Valider » sends the review once changed through
 * onReview, then takes the ingredients from the stock; « Annuler » of the Toast gives the stock back, not the review.
 */
export const useRecipeFinish = (recipeId: string, { onFinished, onReview, review }: Finishing) => {
  const consumption = useStockConsumption(recipeId)
  const units = useUnits()
  const [finished, setFinished] = useState<FinishedRecipe>()
  const [sent, setSent] = useState<Sent>()
  const toast = useFinishToast(consumption, sent, () => {
    setSent(undefined)
  })

  return {
    finished,
    isReading: consumption.isReading,
    toast,

    /** Finishes cooking, sends the review once changed, and takes `ingredients` from the stock; none, nothing is taken. */
    complete: ({ ingredients, review: changed }: FinishChoice) => {
      setFinished(undefined)
      onFinished()

      if (changed !== undefined) {
        onReview(changed)
      }

      const taken = { isReviewed: changed !== undefined, isStockTaken: ingredients.length > 0 }

      setSent(taken)

      if (taken.isStockTaken) {
        consumption.consume(ingredients, (consumedId) => {
          setSent({ ...taken, consumedId })
        })
      }
    },
    dismissSheet: () => {
      setFinished(undefined)
    },
    dismissToast: () => {
      consumption.dismissErrors()
      setSent(undefined)
    },
    finish: (servings: number) => {
      consumption.dismissErrors()
      setSent(undefined)
      consumption.read(servings, (ingredients) => {
        setFinished({ ingredients, review, units: units.data ?? [] })
      })
    },
  }
}

/** Why reading, taking or giving back the stock failed, if it did. */
const consumptionErrorToast = (consumption: StockConsumption, i18n: I18n): ScreenToast | undefined => {
  if (consumption.readError !== null) {
    return errorToast(consumption.readError, i18n._(msg`Le stock n'a pas pu être lu.`), i18n._(msg`Le stock n'a pas pu être lu. Vérifiez la connexion et réessayez.`))
  }

  if (consumption.consumeError !== null) {
    return errorToast(
      consumption.consumeError,
      i18n._(msg`Le stock n'a pas pu être mis à jour.`),
      i18n._(msg`Le stock n'a pas pu être mis à jour. Vérifiez la connexion et réessayez.`),
    )
  }

  if (consumption.cancelError !== null) {
    return errorToast(consumption.cancelError, i18n._(msg`Le retrait n'a pas pu être annulé.`), i18n._(msg`Le retrait n'a pas pu être annulé. Vérifiez la connexion et réessayez.`))
  }

  return undefined
}

/** @param retry - Shown when the request may succeed once sent again, e.g. offline. */
const errorToast = (error: Error, failure: string, retry: string): ScreenToast => {
  return { message: isRetryable(error) ? retry : failure, variant: 'error' }
}

/**
 * « Avis enregistré »; « Stock mis à jour » or « Avis et stock enregistrés » with « Annuler », which gives the stock back
 * then calls onUndone; or why a step failed.
 */
const useFinishToast = (consumption: StockConsumption, sent: Sent | undefined, onUndone: () => void): ScreenToast | undefined => {
  const { i18n, t } = useLingui()
  const failure = consumptionErrorToast(consumption, i18n)

  if (failure !== undefined || sent === undefined) {
    return failure
  }

  const { consumedId, isReviewed, isStockTaken } = sent

  if (consumedId === undefined) {
    return (isReviewed && !isStockTaken) ? { message: t`Avis enregistré`, variant: 'success' } : undefined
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
    message: isReviewed ? t`Avis et stock enregistrés` : t`Stock mis à jour`,
    variant: 'success',
  }
}
