import { useLingui } from '@lingui/react/macro'

import { useUnits } from '@/services/api/use-units'

import { useRecipeServings } from './recipe-servings'
import { toShownIngredients } from './shown-ingredients'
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
 * shopping list, whose « Voir » calls onShowList.
 */
export const useShownRecipe = (recipeId: string, { detail, reviews, versioned }: Shown, onShowList: () => void) => {
  const { i18n } = useLingui()
  const units = useUnits()
  const chosen = useRecipeServings(recipeId, detail?.servings)
  const cooking = useCooking(recipeId, versioned, { ...reviews, servings: chosen.servings })
  const isServingsLocked = cooking.progress.steps.length > 0 && cooking.servings !== undefined
  const servings = (isServingsLocked ? cooking.servings : chosen.servings) ?? detail?.servings
  const shopping = useRecipeShopping(recipeId, { isShown: cooking.mode === 'consultation', servings }, onShowList)

  return {
    chooseServings: chosen.choose,
    cooking,
    ingredients: detail === undefined
      ? []
      : toShownIngredients(detail.ingredients, {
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
