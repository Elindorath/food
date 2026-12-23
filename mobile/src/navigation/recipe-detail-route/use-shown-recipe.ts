import { useLingui } from '@lingui/react/macro'

import { useSettings } from '@/account/settings'
import { useUnits } from '@/services/api/use-units'

import { useRecipeServings } from './recipe-servings'
import { avoidedIngredientsOf, toShownIngredients } from './shown-ingredients'
import { useCooking } from './use-cooking'
import { useRecipeShopping } from './use-recipe-shopping'

import type { RecipeDetail } from '@/services/api/to-recipe-detail'
import type { VersionedRecipe } from '@/services/api/versioned-recipe'

import type { useReviews } from './use-reviews'

type Shown = {
  detail: RecipeDetail | undefined;
  reviews: Pick<ReturnType<typeof useReviews>, 'review' | 'reviews'>;
  versioned: VersionedRecipe | undefined;
}

/**
 * The recipe for the servings shown, cooked or not: those chosen, or those of the cooking session once steps are checked,
 * which keeps them. In consultation, each ingredient tells what the stock covers of it, and what it lacks goes to the
 * shopping list, whose « Voir » calls onShowList; the ingredients the food preferences avoid are pointed out.
 */
export const useShownRecipe = (recipeId: string, { detail, reviews, versioned }: Shown, onShowList: () => void) => {
  const { i18n } = useLingui()
  const units = useUnits()
  const chosen = useRecipeServings(recipeId, detail?.servings)
  const cooking = useCooking(recipeId, versioned, { ...reviews, servings: chosen.servings })
  const isServingsLocked = cooking.progress.steps.length > 0 && cooking.servings !== undefined
  const servings = (isServingsLocked ? cooking.servings : chosen.servings) ?? detail?.servings
  const isConsultation = cooking.mode === 'consultation'
  const shopping = useRecipeShopping(recipeId, { isShown: isConsultation, servings }, onShowList)
  const avoided = useAvoidedIngredients(detail, isConsultation)

  return {
    avoidedIngredients: avoided.map(({ name }) => {
      return name
    }),
    chooseServings: chosen.choose,
    cooking,
    ingredients: detail === undefined
      ? []
      : toShownIngredients(detail.ingredients, {
          avoidedIngredientIds: avoided.map(({ ingredientId }) => {
            return ingredientId
          }),
          factor: (servings ?? detail.servings) / detail.servings,
          i18n,
          stock: shopping.items,
          units: units.data ?? [],
        }),
    isServingsLocked,
    missingCount: shopping.missingCount,
    servings,
    shoppingAction: shopping.action,
    toast: cooking.toast ?? shopping.toast,
    dismissToast: () => {
      cooking.dismissError()
      cooking.finishing.dismissToast()
      shopping.dismissToast()
    },
  }
}

/** The ingredients of `detail` the food preferences avoid, while `isShown`. */
const useAvoidedIngredients = (detail: RecipeDetail | undefined, isShown: boolean) => {
  const { settings } = useSettings()

  return (isShown && detail !== undefined) ? avoidedIngredientsOf(detail.ingredients, settings.avoidedIngredients) : []
}
