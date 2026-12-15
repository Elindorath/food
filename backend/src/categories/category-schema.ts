import * as z from 'zod'

import { createPageSchema } from '../common/zod/pagination-schema.ts'
import { categoryKindEnum } from '../database/schema/category-table.ts'

const categorySchema = z.object({
  id: z.uuid(),
  kind: z.enum(categoryKindEnum.enumValues),
  label: z.string(),
}).meta({ id: 'Category' })

const categoryPageSchema = createPageSchema('CategoryPage', categorySchema)

type CategoryPage = z.output<typeof categoryPageSchema>

export { categoryPageSchema }
export type { CategoryPage }
