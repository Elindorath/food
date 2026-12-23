import { useSyncExternalStore } from 'react'

// Kept until the app closes.
const servingsByRecipe = new Map<string, number>()
const listeners = new Set<() => void>()

/** Forgets every choice, as the app starting does. */
const forgetRecipeServings = () => {
  servingsByRecipe.clear()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

/** The servings chosen for the recipe while the app stays open, `servings` until one is chosen. */
const useRecipeServings = (recipeId: string, servings: number | undefined) => {
  const chosen = useSyncExternalStore(subscribe, () => {
    return servingsByRecipe.get(recipeId)
  })

  return {
    servings: chosen ?? servings,
    choose: (next: number) => {
      servingsByRecipe.set(recipeId, next)

      for (const listener of listeners) {
        listener()
      }
    },
  }
}

export { forgetRecipeServings, useRecipeServings }
