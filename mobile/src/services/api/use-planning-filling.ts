import { useMutation, useQueryClient } from '@tanstack/react-query'

import { useSettings } from '@/account/settings'
import { filtersOf, toFilterQuery } from '@/components/search/recipe-filters'

import { fetchMainCourses } from './fetch-main-courses'
import { createMealPlanEntry } from './gen/clients/createMealPlanEntry'
import { deleteMealPlanEntry } from './gen/clients/deleteMealPlanEntry'
import { generateId } from './generate-id'
import { pickRecipes } from './pick-recipes'
import { toMealSlot } from './to-planned-meal'
import { refreshPlanned } from './use-planning-changes'

import type { FilledSlots, PlannedMeal, Slot } from '@/components/planning/planning'

type Filling = {

  /** The meals of the week: their recipes are not planned again. */
  plannedMeals: PlannedMeal[];
  slots: Slot[];
}

/**
 * Plans in each slot a main course found by a search from the search preferences, with the default servings; `undo`
 * removes the meals it planned.
 */
export const usePlanningFilling = () => {
  const queryClient = useQueryClient()
  const { settings } = useSettings()

  const onSettled = async () => {
    await refreshPlanned(queryClient)
  }

  const filling = useMutation({
    mutationFn: async ({ plannedMeals, slots }: Filling): Promise<FilledSlots> => {
      const recipeIdsByMonth = await fetchMainCourses(toFilterQuery(filtersOf(settings)), slots)
      const picks = pickRecipes(slots, recipeIdsByMonth, plannedMeals.map(({ recipe }) => {
        return recipe.id
      }))
      const mealIds = await settleAll(picks.map(async ({ recipeId, slot }) => {
        const body = { id: generateId(), recipeId, date: slot.date.toString(), servings: settings.defaultServings, slot: toMealSlot(slot.meal) }

        await createMealPlanEntry({ body }).unwrap()

        return body.id
      }))

      return { mealIds, unfilledCount: slots.length - mealIds.length }
    },
    onSettled,
  })
  const removal = useMutation({
    mutationFn: async (mealIds: string[]) => {
      await settleAll(mealIds.map(async (id) => {
        await deleteMealPlanEntry({ path: { id } }).unwrap()
      }))
    },
    onSettled,
  })

  return {
    error: filling.error ?? removal.error,
    isFilling: filling.isPending || removal.isPending,
    dismissError: () => {
      filling.reset()
      removal.reset()
    },
    fillSlots: (variables: Filling, onFilled: (filled: FilledSlots) => void) => {
      filling.mutate(variables, { onSuccess: onFilled })
    },
    undo: (mealIds: string[]) => {
      removal.mutate(mealIds)
    },
  }
}

/** Waits for every write, even once one failed, so that the planning read next has them all; then throws the first failure. */
const settleAll = async <Value>(writes: Array<Promise<Value>>) => {
  await Promise.allSettled(writes)

  return Promise.all(writes)
}
