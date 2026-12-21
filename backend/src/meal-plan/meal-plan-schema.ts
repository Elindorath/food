import * as z from 'zod'

import { clientIdSchema } from '../common/zod/client-id-schema.ts'
import { instantSchema, parseInstant } from '../common/zod/instant-schema.ts'
import { createPageSchema, paginationSchema } from '../common/zod/pagination-schema.ts'
import { plainDateSchema } from '../common/zod/plain-date-schema.ts'
import { recipeSummarySchema } from '../recipes/recipe-summary-schema.ts'

const MAX_SERVINGS = 100
const MAX_RANGE_DAYS = 31

const mealSlotSchema = z.enum(['LUNCH', 'DINNER']).meta({ id: 'MealSlot' })

const servingsSchema = z.int().min(1)
  .max(MAX_SERVINGS)

const createMealPlanEntrySchema = z.strictObject({
  id: clientIdSchema.optional(),
  recipeId: z.uuid(),
  date: plainDateSchema,
  servings: servingsSchema,
  slot: mealSlotSchema,
}).meta({ id: 'CreateMealPlanEntry' })

// `date` and `slot` move together. `changedAt`, the client time of the change, decides between concurrent changes.
const mealPlanEntryPatchSchema = z.strictObject({
  changedAt: instantSchema.transform(parseInstant),
  date: plainDateSchema.optional(),
  servings: servingsSchema.optional(),
  slot: mealSlotSchema.optional(),
}).superRefine((patch, context) => {
  if ((patch.date === undefined) !== (patch.slot === undefined)) {
    context.addIssue({ code: 'custom', message: 'Date and slot are sent together', path: [patch.date === undefined ? 'date' : 'slot'] })
  }

  if (patch.date === undefined && patch.servings === undefined) {
    context.addIssue({ code: 'custom', message: 'Nothing to change' })
  }
})
  .meta({ id: 'MealPlanEntryPatch' })

const mealPlanEntrySchema = z.object({
  id: z.uuid(),
  date: z.iso.date(),
  recipe: recipeSummarySchema,
  // The recipe was deleted: the meal keeps it.
  recipeArchived: z.boolean(),
  servings: z.int().min(1),
  slot: mealSlotSchema,
}).meta({ id: 'MealPlanEntry' })

const mealPlanEntryPageSchema = createPageSchema('MealPlanEntryPage', mealPlanEntrySchema)

// Dates from `from` to `to` included.
const mealPlanQuerySchema = paginationSchema.extend({
  from: plainDateSchema,
  to: plainDateSchema,
}).superRefine(({ from, to }, context) => {
  const days = from.until(to).days

  if (days < 0 || days >= MAX_RANGE_DAYS) {
    context.addIssue({ code: 'custom', message: `The range runs forward over at most ${MAX_RANGE_DAYS} days`, path: ['to'] })
  }
})

const mealPlanEntryParametersSchema = z.object({ id: z.uuid() })

type CreateMealPlanEntry = z.output<typeof createMealPlanEntrySchema>
type MealPlanEntry = z.output<typeof mealPlanEntrySchema>
type MealPlanEntryPage = z.output<typeof mealPlanEntryPageSchema>
type MealPlanEntryParameters = z.output<typeof mealPlanEntryParametersSchema>
type MealPlanEntryPatch = z.output<typeof mealPlanEntryPatchSchema>
type MealPlanQuery = z.output<typeof mealPlanQuerySchema>
type MealSlot = z.output<typeof mealSlotSchema>

export {
  createMealPlanEntrySchema,
  mealPlanEntryPageSchema,
  mealPlanEntryParametersSchema,
  mealPlanEntryPatchSchema,
  mealPlanEntrySchema,
  mealPlanQuerySchema,
  mealSlotSchema,
}
export type { CreateMealPlanEntry, MealPlanEntry, MealPlanEntryPage, MealPlanEntryParameters, MealPlanEntryPatch, MealPlanQuery, MealSlot }
