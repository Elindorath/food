import * as z from 'zod'

import { clientIdSchema } from '../common/zod/client-id-schema.ts'
import { instantSchema, parseInstant } from '../common/zod/instant-schema.ts'

const MAX_SERVINGS = 100
const MAX_CHECKS = 100

const createCookingSessionSchema = z.strictObject({
  id: clientIdSchema.optional(),
  recipeId: z.uuid(),
  servings: z.int().min(1)
    .max(MAX_SERVINGS),
}).meta({ id: 'CreateCookingSession' })

// The checks for `recipeVersion`, sent together. `changedAt`, the client time of the change, decides between concurrent changes.
const cookingProgressSchema = z.strictObject({
  changedAt: instantSchema.transform(parseInstant),
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A bound, not a fixed length.
  checkedIngredientIds: z.array(z.uuid()).max(MAX_CHECKS),
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A bound, not a fixed length.
  checkedStepPositions: z.array(z.int().min(1)).max(MAX_CHECKS),
  recipeVersion: z.int().min(1),
}).superRefine(({ checkedIngredientIds, checkedStepPositions }, context) => {
  const addRepeats = (key: string, values: unknown[]) => {
    for (const [index, value] of values.entries()) {
      if (values.indexOf(value) !== index) {
        context.addIssue({ code: 'custom', message: 'A check appears once', path: [key, index] })
      }
    }
  }

  addRepeats('checkedIngredientIds', checkedIngredientIds)
  addRepeats('checkedStepPositions', checkedStepPositions)
})
  .meta({ id: 'CookingProgress' })

const cookingSessionFinishSchema = z.strictObject({ changedAt: instantSchema.transform(parseInstant) }).meta({ id: 'CookingSessionFinish' })

const cookingSessionSchema = z.object({
  id: z.uuid(),
  recipeId: z.uuid(),
  abandonedAt: instantSchema.nullable(),
  checkedIngredientIds: z.array(z.uuid()),
  checkedStepPositions: z.array(z.int().min(1)),
  finishedAt: instantSchema.nullable(),
  // The current version of the recipe: checks made for an earlier one are cleared.
  recipeVersion: z.int().min(1),
  servings: z.int().min(1),
}).meta({ id: 'CookingSession' })

const cookingSessionParametersSchema = z.object({ id: z.uuid() })

const recipeCookingSessionParametersSchema = z.object({ recipeId: z.uuid() })

type CookingProgress = z.output<typeof cookingProgressSchema>
type CookingSession = z.output<typeof cookingSessionSchema>
type CookingSessionFinish = z.output<typeof cookingSessionFinishSchema>
type CookingSessionParameters = z.output<typeof cookingSessionParametersSchema>
type CreateCookingSession = z.output<typeof createCookingSessionSchema>
type RecipeCookingSessionParameters = z.output<typeof recipeCookingSessionParametersSchema>

export {
  cookingProgressSchema,
  cookingSessionFinishSchema,
  cookingSessionParametersSchema,
  cookingSessionSchema,
  createCookingSessionSchema,
  recipeCookingSessionParametersSchema,
}
export type { CookingProgress, CookingSession, CookingSessionFinish, CookingSessionParameters, CreateCookingSession, RecipeCookingSessionParameters }
