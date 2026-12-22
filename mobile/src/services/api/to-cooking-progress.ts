import type { CookingProgress } from '@/screens/recipe-detail-screen/recipe-detail-screen'

import type { CookingSession } from './gen/types/CookingSession'
import type { Recipe } from './gen/types/Recipe'

type Checks = Pick<CookingSession, 'checkedIngredientIds' | 'checkedStepPositions'>

const STRONG_ETAG = /^"(?<version>\d+)"$/u

/** The checks of the detail as the API takes them: by ingredient id and step position. */
const toChecks = ({ ingredients, steps }: CookingProgress, recipe: Recipe): Checks => {
  return {
    checkedIngredientIds: ingredients
      .map((rank) => {
        return recipe.ingredients.at(rank)?.ingredientId
      })
      .filter((id) => {
        return id !== undefined
      }),
    checkedStepPositions: steps.map((rank) => {
      return rank + 1
    }),
  }
}

/** The checks of a session as the detail shows them: by rank in the recipe. Step positions start at 1, ranks at 0. */
const toCookingProgress = ({ checkedIngredientIds, checkedStepPositions }: Checks, recipe: Recipe): CookingProgress => {
  return {
    ingredients: checkedIngredientIds
      .map((id) => {
        return recipe.ingredients.findIndex(({ ingredientId }) => {
          return ingredientId === id
        })
      })
      .filter((rank) => {
        return rank >= 0
      }),
    steps: checkedStepPositions
      .map((position) => {
        return position - 1
      })
      .filter((rank) => {
        return rank < recipe.steps.length
      }),
  }
}

/** The version of a recipe its ETag names. */
const versionOfEtag = (etag: string) => {
  const version = STRONG_ETAG.exec(etag)?.groups?.version

  if (version === undefined) {
    throw new TypeError(`Not the ETag of a recipe version: ${etag}`)
  }

  return Number(version)
}

export { toChecks, toCookingProgress, versionOfEtag }
