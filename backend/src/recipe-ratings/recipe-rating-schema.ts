import * as z from 'zod'

import { instantSchema, parseInstant } from '../common/zod/instant-schema.ts'

const MIN_RATING = 1
const MAX_RATING = 5
const MAX_REMARK_LENGTH = 1_000

const valueSchema = z.int().min(MIN_RATING)
  .max(MAX_RATING)

// The rating of the caller: `value` null removes it with its remark. `changedAt`, the client time of the change, decides between concurrent changes.
const recipeRatingWriteSchema = z.strictObject({
  changedAt: instantSchema.transform(parseInstant),
  remark: z.string().trim()
    .min(1)
    .max(MAX_REMARK_LENGTH)
    .nullable(),
  value: valueSchema.nullable(),
}).superRefine(({ remark, value }, context) => {
  if (remark !== null && value === null) {
    context.addIssue({ code: 'custom', message: 'A remark needs a rating', path: ['remark'] })
  }
})
  .meta({ id: 'RecipeRatingWrite' })

// The average of every user and the rating of the caller, null while the caller has none.
const recipeRatingSchema = z.object({
  recipeId: z.uuid(),
  ratingAverage: z.number().nullable(),
  ratingCount: z.int().min(0),
  remark: z.string().nullable(),
  value: valueSchema.nullable(),
}).meta({ id: 'RecipeRating' })

const recipeRatingParametersSchema = z.object({ recipeId: z.uuid() })

type RecipeRating = z.output<typeof recipeRatingSchema>
type RecipeRatingParameters = z.output<typeof recipeRatingParametersSchema>
type RecipeRatingWrite = z.output<typeof recipeRatingWriteSchema>

export { recipeRatingParametersSchema, recipeRatingSchema, recipeRatingWriteSchema }
export type { RecipeRating, RecipeRatingParameters, RecipeRatingWrite }
