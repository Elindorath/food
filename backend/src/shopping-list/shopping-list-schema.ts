import * as z from 'zod'

import { checkDateRange } from '../common/zod/date-range.ts'
import { instantSchema, parseInstant } from '../common/zod/instant-schema.ts'
import { plainDateSchema } from '../common/zod/plain-date-schema.ts'
import { quantitySchema } from '../common/zod/quantity-schema.ts'
import { mealSlotSchema } from '../meal-plan/meal-plan-schema.ts'

const MAX_NEEDS = 100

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
  status: z.enum(['TO_BUY', 'CHECKED']).meta({ id: 'ShoppingItemStatus' }),
  unitCode: z.string().nullable(),
}).meta({ id: 'ShoppingListItem' })

const shoppingListSchema = z.object({
  // By aisle rank, then name.
  items: z.array(shoppingListItemSchema),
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

type ShoppingItemAdded = z.output<typeof shoppingItemAddedSchema>
type ShoppingItemChecked = z.output<typeof shoppingItemCheckedSchema>
type ShoppingItemParameters = z.output<typeof shoppingItemParametersSchema>
type ShoppingItemRemoved = z.output<typeof shoppingItemRemovedSchema>
type ShoppingList = z.output<typeof shoppingListSchema>
type ShoppingListQuery = z.output<typeof shoppingListQuerySchema>
type ShownNeed = z.output<typeof shownNeedSchema>

export {
  shoppingItemAddedSchema,
  shoppingItemCheckedSchema,
  shoppingItemParametersSchema,
  shoppingItemRemovedSchema,
  shoppingListQuerySchema,
  shoppingListSchema,
}
export type { ShoppingItemAdded, ShoppingItemChecked, ShoppingItemParameters, ShoppingItemRemoved, ShoppingList, ShoppingListQuery, ShownNeed }
