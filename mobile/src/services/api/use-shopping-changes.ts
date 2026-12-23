import { useMutation, useQueryClient } from '@tanstack/react-query'

import { FALLBACK_LOCATION } from '@/components/stock/stock'

import { apiNow } from './api-now'
import { generateId } from './generate-id'
import { shoppingChangeOptions } from './shopping-queue'

import type { ShoppingItem } from '@/components/shopping/shopping'
import type { ShoppingItemChange } from '@/components/shopping/shopping-item-sheet'
import type { StockLocation } from '@/components/stock/stock'

import type { Ingredient } from './gen/types/Ingredient'
import type { ShoppingChange, ShoppingLine } from './shopping-change'

type AddedIngredient = Pick<Ingredient, 'defaultAisleCode' | 'id' | 'name'>

const NO_QUANTITY: ShoppingItemChange = { quantity: null, unitCode: null }

/**
 * Checks, removes, restores, adds and puts away items: each change shows at once in `useShoppingList`, waits for the
 * API if it cannot be reached, and disappears if the API refuses it.
 */
export const useShoppingChanges = () => {
  const { mutate } = useMutation(shoppingChangeOptions(useQueryClient()))

  return {
    /** Adds an ingredient by hand, without quantity. */
    addIngredient: ({ id, name, defaultAisleCode }: AddedIngredient) => {
      mutate({ body: { ...NO_QUANTITY, changedAt: apiNow() }, ingredient: { id, name, aisleCode: defaultAisleCode }, type: 'add' })
    },
    changeAdded: ({ ingredientId, name, aisle }: ShoppingItem, change: ShoppingItemChange) => {
      mutate({ body: { ...change, changedAt: apiNow() }, ingredient: { id: ingredientId, name, aisleCode: aisle }, type: 'add' })
    },
    check: (item: ShoppingItem, isChecked: boolean) => {
      mutate({ body: { ...statusBody(item), checked: isChecked }, line: toLine(item), type: 'check' })
    },

    /** Stores the checked items in the stock, each as a new batch at its location: they leave the list. */
    putAway: (items: ShoppingItem[], locations: { [id: string]: StockLocation; }) => {
      mutate(toPutAway(items, locations))
    },
    remove: (item: ShoppingItem) => {
      mutate({ body: { ...statusBody(item), removed: true }, line: toLine(item), type: 'remove' })
    },

    /** Undoes a removal. */
    restore: (item: ShoppingItem) => {
      mutate({ body: { ...statusBody(item), removed: false }, line: toLine(item), type: 'remove' })
    },
  }
}

/** The recipes of the needs added from recipes. */
const recipeIdsOf = (item: ShoppingItem) => {
  return (item.recipeNeeds ?? []).map(({ recipeId }) => {
    return recipeId
  })
}

/** The needs of the item as the list shows them. */
const shownNeedsOf = (item: ShoppingItem) => {
  return item.usages.map(({ mealPlanEntryId, quantity }) => {
    return { mealPlanEntryId, quantity, unitCode: item.unitCode ?? '' }
  })
}

/** What a check or a removal covers: the needs as the list shows them, and those added by hand or from recipes. */
const statusBody = (item: ShoppingItem) => {
  return { addedNeed: item.added !== undefined, changedAt: apiNow(), needs: shownNeedsOf(item), recipeNeeds: recipeIdsOf(item) }
}

const toLine = ({ ingredientId, name, unitCode }: ShoppingItem): ShoppingLine => {
  return { ingredientId, name, unitCode: unitCode ?? null }
}

const toPutAway = (items: ShoppingItem[], locations: { [id: string]: StockLocation; }): ShoppingChange => {
  return {
    body: {
      changedAt: apiNow(),
      items: items.map((item) => {
        return {
          ingredientId: item.ingredientId,
          stockItemId: generateId(),
          addedNeed: item.added !== undefined,
          locationCode: locations[item.id] ?? FALLBACK_LOCATION,
          needs: shownNeedsOf(item),
          quantity: item.quantity ?? null,
          recipeNeeds: recipeIdsOf(item),
          unitCode: item.unitCode ?? null,
        }
      }),
    },
    lines: items.map((item) => {
      return toLine(item)
    }),
    type: 'putAway',
  }
}
