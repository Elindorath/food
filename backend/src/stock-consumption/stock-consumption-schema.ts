import * as z from 'zod'

import { clientIdSchema } from '../common/zod/client-id-schema.ts'
import { instantSchema, parseInstant } from '../common/zod/instant-schema.ts'
import { quantitySchema } from '../common/zod/quantity-schema.ts'

const MAX_CONSUMED_INGREDIENTS = 100

const recipeStockParametersSchema = z.object({ recipeId: z.uuid() })

const recipeStockQuerySchema = z.object({ servings: z.coerce.number().int().min(1) })

// A recipe ingredient, in the recipe's unit.
const recipeStockItemSchema = z.object({
  ingredientId: z.uuid(),
  name: z.string(),
  // On the shopping list by hand or from a recipe, to buy or in the cart.
  inShoppingList: z.boolean(),
  // What the batches of known quantity hold.
  inStock: z.number(),
  // Never bought: it misses nothing.
  isStaple: z.boolean(),
  // What the stock lacks for the need, rounded up; nothing when a batch has no quantity.
  missing: z.number(),
  // For the servings asked.
  needed: z.number(),
  // What finishing the recipe takes: the need, up to the stock.
  take: z.number(),
  unitCode: z.string(),
}).meta({ id: 'RecipeStockItem' })

const recipeStockSchema = z.object({ items: z.array(recipeStockItemSchema) }).meta({ id: 'RecipeStock' })

const consumedIngredientSchema = z.strictObject({
  ingredientId: z.uuid(),
  quantity: quantitySchema,
  unitCode: z.string(),
})

const createStockConsumptionSchema = z.strictObject({
  id: clientIdSchema.optional(),
  recipeId: z.uuid(),
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- Bounds, not a fixed length.
  items: z.array(consumedIngredientSchema).min(1).max(MAX_CONSUMED_INGREDIENTS),
  // Client time of the consumption.
  occurredAt: instantSchema.transform(parseInstant),
}).superRefine(({ items }, context) => {
  const seen = new Set<string>()

  for (const [index, { ingredientId }] of items.entries()) {
    if (seen.has(ingredientId)) {
      context.addIssue({ code: 'custom', message: 'An ingredient appears once', path: ['items', index, 'ingredientId'] })
    }

    seen.add(ingredientId)
  }
})
  .meta({ id: 'CreateStockConsumption' })

const stockConsumptionSchema = z.object({
  id: z.uuid(),
  recipeId: z.uuid(),
  occurredAt: instantSchema,
}).meta({ id: 'StockConsumption' })

const stockConsumptionParametersSchema = z.object({ id: z.uuid() })

type CreateStockConsumption = z.output<typeof createStockConsumptionSchema>
type RecipeStock = z.output<typeof recipeStockSchema>
type RecipeStockParameters = z.output<typeof recipeStockParametersSchema>
type RecipeStockQuery = z.output<typeof recipeStockQuerySchema>
type StockConsumption = z.output<typeof stockConsumptionSchema>
type StockConsumptionParameters = z.output<typeof stockConsumptionParametersSchema>

export {
  createStockConsumptionSchema,
  recipeStockParametersSchema,
  recipeStockQuerySchema,
  recipeStockSchema,
  stockConsumptionParametersSchema,
  stockConsumptionSchema,
}
export type { CreateStockConsumption, RecipeStock, RecipeStockParameters, RecipeStockQuery, StockConsumption, StockConsumptionParameters }
