import { MEAL_OF_SLOT } from './to-planned-meal'

import type { ShoppingItem } from '@/components/shopping/shopping'

import type { ShoppingListItem } from './gen/types/ShoppingListItem'

/** An item of `GET /me/shopping-list`, as the list shows it: one per ingredient and unit. */
const toShoppingItem = (item: ShoppingListItem): ShoppingItem => {
  return {
    id: `${item.ingredientId}:${item.unitCode ?? ''}`,
    ingredientId: item.ingredientId,
    name: item.name,
    added: item.added === null ? undefined : { quantity: item.added.quantity ?? undefined, unitCode: item.added.unitCode ?? undefined },
    aisle: item.aisleCode,
    checked: item.status === 'CHECKED',
    quantity: item.quantity ?? undefined,
    recipeNeeds: item.recipeNeeds.map(({ recipeId, quantity, recipeTitle }) => {
      return { recipeId, quantity, recipeTitle }
    }),
    unitCode: item.unitCode ?? undefined,
    usages: item.needs.map((need) => {
      return {
        mealPlanEntryId: need.mealPlanEntryId,
        date: Temporal.PlainDate.from(need.date),
        meal: MEAL_OF_SLOT[need.slot],
        quantity: need.quantity,
        recipeTitle: need.recipeTitle,
      }
    }),
  }
}

export { toShoppingItem }
