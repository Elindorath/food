import { msg, plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'

import { isRetryable } from '@/services/api/is-retryable'
import { missingItems } from '@/services/api/to-ingredient-stock'
import { useRecipeStock } from '@/services/api/use-recipe-stock'

import type { ScreenToast } from '@/components/floating-toast'
import type { ShoppingAction } from '@/components/recipe/recipe-ingredients-section'

type Shown = {
  isShown: boolean;
  servings: number | undefined;
}

/**
 * What the stock holds of the recipe's ingredients for `servings`, read while `isShown`, and adding what it lacks to the
 * shopping list, told in a Toast whose « Voir » calls onShowList.
 */
export const useRecipeShopping = (recipeId: string, { isShown, servings }: Shown, onShowList: () => void) => {
  const { i18n, t } = useLingui()
  const stock = useRecipeStock(recipeId, servings, isShown)
  const items = stock.items ?? []
  const missingCount = missingItems(items).length
  const isListed = items.some(({ inShoppingList, missing }) => {
    return missing > 0 && inShoppingList
  })

  const action = (): ShoppingAction | undefined => {
    if (missingCount > 0) {
      return { count: missingCount, isAdding: stock.isAdding, kind: 'add', onPress: stock.addMissing }
    }

    return isListed ? { kind: 'view', onPress: onShowList } : undefined
  }

  const toast = (): ScreenToast | undefined => {
    if (stock.addError !== null) {
      return {
        message: isRetryable(stock.addError)
          ? t`Les ingrédients n'ont pas pu être ajoutés aux courses. Vérifiez la connexion et réessayez.`
          : t`Les ingrédients n'ont pas pu être ajoutés aux courses.`,
        variant: 'error',
      }
    }

    if (stock.addedCount === undefined) {
      return undefined
    }

    return {
      action: { label: t`Voir`, onPress: onShowList },
      message: i18n._(msg`${plural(stock.addedCount, { one: '# ingrédient ajouté aux courses', other: '# ingrédients ajoutés aux courses' })}`),
      variant: 'success',
    }
  }

  return {
    action: action(),
    dismissToast: stock.dismiss,
    items: stock.items,
    missingCount,
    toast: toast(),
  }
}
