import * as z from 'zod'

import { instantSchema } from '../common/zod/instant-schema.ts'
import { createPageSchema, paginationSchema } from '../common/zod/pagination-schema.ts'

const MAX_SEARCH_LENGTH = 100

const adminRecipeQuerySchema = paginationSchema.extend({
  authorId: z.uuid().optional(),
  q: z.string().trim()
    .max(MAX_SEARCH_LENGTH)
    .optional()
    .meta({ description: 'Text the title, or the name or address of the author, contains, case and accents ignored.' }),
})

const adminRecipeSchema = z.object({
  authorId: z.uuid(),
  authorName: z.string().nullable(),
  id: z.uuid(),
  // Null once the account of the author is deleted, or for a guest.
  authorEmail: z.string().nullable(),
  createdAt: instantSchema,
  dishTypeCode: z.string(),
  // `null` while the recipe has no rating.
  ratingAverage: z.number().nullable(),
  ratingCount: z.int().min(0),
  title: z.string(),
}).meta({ id: 'AdminRecipe' })

const adminRecipePageSchema = createPageSchema('AdminRecipePage', adminRecipeSchema)

type AdminRecipePage = z.output<typeof adminRecipePageSchema>
type AdminRecipeQuery = z.output<typeof adminRecipeQuerySchema>

export { adminRecipePageSchema, adminRecipeQuerySchema }
export type { AdminRecipePage, AdminRecipeQuery }
