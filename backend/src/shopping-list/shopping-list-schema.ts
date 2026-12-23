import * as z from 'zod'

import { clientIdSchema } from '../common/zod/client-id-schema.ts'
import { checkDateRange } from '../common/zod/date-range.ts'
import { instantSchema, parseInstant } from '../common/zod/instant-schema.ts'
import { plainDateSchema } from '../common/zod/plain-date-schema.ts'
import { quantitySchema } from '../common/zod/quantity-schema.ts'
import { mealSlotSchema } from '../meal-plan/meal-plan-schema.ts'

const MAX_NEEDS = 100
const MAX_PUT_AWAY_ITEMS = 100
const MAX_RECIPE_NEED_ITEMS = 100

// Meals planned from `from` to `to` included.
const shoppingListQuerySchema = z.object({
  from: plainDateSchema,
  to: plainDateSchema,
}).superRefine(checkDateRange)

const shoppingListNeedSchema = z.object({
  mealPlanEntryId: z.uuid(),
  recipeId: z.uuid(),
  date: z.iso.date(),
  // In the unit of its item, rounded up.
  quantity: z.number(),
  recipeTitle: z.string(),
  slot: mealSlotSchema,
  unitCode: z.string(),
}).meta({ id: 'ShoppingListNeed' })

const shoppingListRecipeNeedSchema = z.object({
  recipeId: z.uuid(),
  // In the unit of its item, rounded up.
  quantity: z.number(),
  recipeTitle: z.string(),
  unitCode: z.string(),
}).meta({ id: 'ShoppingListRecipeNeed' })

const shoppingListItemSchema = z.object({
  ingredientId: z.uuid(),
  name: z.string(),
  // The need added by hand, with its optional quantity.
  added: z.object({ quantity: z.number().nullable(), unitCode: z.string().nullable() }).nullable(),
  aisleCode: z.string(),
  // The needs of the planned meals, by date and slot.
  needs: z.array(shoppingListNeedSchema),
  // To buy, or in the cart once every need left is checked; null when only a need without quantity is left.
  quantity: z.number().nullable(),
  // The needs added from recipes, by recipe title.
  recipeNeeds: z.array(shoppingListRecipeNeedSchema),
  status: z.enum(['TO_BUY', 'CHECKED']).meta({ id: 'ShoppingItemStatus' }),
  unitCode: z.string().nullable(),
}).meta({ id: 'ShoppingListItem' })

const stockedIngredientSchema = z.object({
  ingredientId: z.uuid(),
  name: z.string(),
  // Where the ingredient goes once added by hand.
  aisleCode: z.string(),
}).meta({ id: 'StockedIngredient' })

const shoppingListSchema = z.object({
  // By aisle rank, then name.
  items: z.array(shoppingListItemSchema),
  // Needed by the planned meals but left out of the list: covered by the stock, or staples. By name.
  stocked: z.array(stockedIngredientSchema),
}).meta({ id: 'ShoppingList' })

// A need of a planned meal as the app showed it.
const shownNeedSchema = z.strictObject({
  mealPlanEntryId: z.uuid(),
  quantity: quantitySchema,
  unitCode: z.string(),
})

const shownNeedsShape = {
  // Also applies to the need added by hand.
  addedNeed: z.boolean(),
  changedAt: instantSchema.transform(parseInstant),
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
  needs: z.array(shownNeedSchema).max(MAX_NEEDS),
  // The recipes of the needs added from recipes.
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
  recipeNeeds: z.array(z.uuid()).max(MAX_NEEDS),
}

const shoppingItemCheckedSchema = z.strictObject({ ...shownNeedsShape, checked: z.boolean() }).meta({ id: 'ShoppingItemChecked' })

const shoppingItemRemovedSchema = z.strictObject({ ...shownNeedsShape, removed: z.boolean() }).meta({ id: 'ShoppingItemRemoved' })

const shoppingItemAddedSchema = z.strictObject({
  changedAt: instantSchema.transform(parseInstant),
  quantity: quantitySchema.nullable(),
  unitCode: z.string().nullable(),
}).superRefine(({ quantity, unitCode }, context) => {
  if ((quantity === null) !== (unitCode === null)) {
    context.addIssue({ code: 'custom', message: 'Quantity and unit are sent together', path: [quantity === null ? 'quantity' : 'unitCode'] })
  }
})
  .meta({ id: 'ShoppingItemAdded' })

const shoppingItemParametersSchema = z.object({ ingredientId: z.uuid() })

// A checked item as the app showed it, stored as a new batch of the stock.
const putAwayItemSchema = z.strictObject({
  ingredientId: z.uuid(),
  // The new batch, proposed by the app.
  stockItemId: clientIdSchema,
  // Also stores the need added by hand.
  addedNeed: z.boolean(),
  locationCode: z.string(),
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
  needs: z.array(shownNeedSchema).max(MAX_NEEDS),
  quantity: quantitySchema.nullable(),
  // Also stores the needs added from these recipes.
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
  recipeNeeds: z.array(z.uuid()).max(MAX_NEEDS),
  unitCode: z.string().nullable(),
}).superRefine(({ quantity, unitCode }, context) => {
  if ((quantity === null) !== (unitCode === null)) {
    context.addIssue({ code: 'custom', message: 'Quantity and unit are both null or both set', path: [quantity === null ? 'quantity' : 'unitCode'] })
  }
})

const shoppingPutAwaySchema = z.strictObject({
  changedAt: instantSchema.transform(parseInstant),
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- Bounds, not a fixed length.
  items: z.array(putAwayItemSchema).min(1).max(MAX_PUT_AWAY_ITEMS),
}).meta({ id: 'ShoppingPutAway' })

// What a recipe misses, added to the shopping list from it.
const shoppingRecipeNeedsSchema = z.strictObject({
  recipeId: z.uuid(),
  changedAt: instantSchema.transform(parseInstant),
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- Bounds, not a fixed length.
  items: z.array(z.strictObject({ ingredientId: z.uuid(), quantity: quantitySchema, unitCode: z.string() })).min(1).max(MAX_RECIPE_NEED_ITEMS),
}).superRefine(({ items }, context) => {
  const seen = new Set<string>()

  for (const [index, { ingredientId }] of items.entries()) {
    if (seen.has(ingredientId)) {
      context.addIssue({ code: 'custom', message: 'An ingredient appears once', path: ['items', index, 'ingredientId'] })
    }

    seen.add(ingredientId)
  }
})
  .meta({ id: 'ShoppingRecipeNeeds' })

type ShoppingItemAdded = z.output<typeof shoppingItemAddedSchema>
type ShoppingItemChecked = z.output<typeof shoppingItemCheckedSchema>
type ShoppingItemParameters = z.output<typeof shoppingItemParametersSchema>
type ShoppingItemRemoved = z.output<typeof shoppingItemRemovedSchema>
type ShoppingList = z.output<typeof shoppingListSchema>
type ShoppingListQuery = z.output<typeof shoppingListQuerySchema>
type ShoppingPutAway = z.output<typeof shoppingPutAwaySchema>
type ShoppingRecipeNeeds = z.output<typeof shoppingRecipeNeedsSchema>
type ShownNeed = z.output<typeof shownNeedSchema>

export {
  shoppingItemAddedSchema,
  shoppingItemCheckedSchema,
  shoppingItemParametersSchema,
  shoppingItemRemovedSchema,
  shoppingListQuerySchema,
  shoppingListSchema,
  shoppingPutAwaySchema,
  shoppingRecipeNeedsSchema,
}
export type {
  ShoppingItemAdded,
  ShoppingItemChecked,
  ShoppingItemParameters,
  ShoppingItemRemoved,
  ShoppingList,
  ShoppingListQuery,
  ShoppingPutAway,
  ShoppingRecipeNeeds,
  ShownNeed,
}
