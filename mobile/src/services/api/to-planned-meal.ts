import { toRecipeSummary } from './to-recipe-summary'

import type { Meal, PlannedMeal } from '@/components/planning/planning'

import type { MealPlanEntry } from './gen/types/MealPlanEntry'
import type { MealSlotKey } from './gen/types/MealSlot'

const MEAL_OF_SLOT = { DINNER: 'dinner', LUNCH: 'lunch' } as const satisfies { [Key in MealSlotKey]: Meal }

const SLOT_OF_MEAL = { dinner: 'DINNER', lunch: 'LUNCH' } as const satisfies { [Key in Meal]: MealSlotKey }

const toMealSlot = (meal: Meal): MealSlotKey => {
  return SLOT_OF_MEAL[meal]
}

/** A meal of `GET /me/meal-plan-entries`, as the planning shows it. */
const toPlannedMeal = (entry: MealPlanEntry): PlannedMeal => {
  return {
    id: entry.id,
    archived: entry.recipeArchived,
    date: Temporal.PlainDate.from(entry.date),
    meal: MEAL_OF_SLOT[entry.slot],
    recipe: toRecipeSummary(entry.recipe),
    servings: entry.servings,
  }
}

export { MEAL_OF_SLOT, toMealSlot, toPlannedMeal }
