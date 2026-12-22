import * as z from 'zod'

import { createPageSchema } from '../common/zod/pagination-schema.ts'

const storageLocationKindSchema = z.object({
  code: z.string(),
  label: z.string(),
  // Order of the locations in the stock.
  rank: z.int(),
}).meta({ id: 'StorageLocationKind' })

const storageLocationKindPageSchema = createPageSchema('StorageLocationKindPage', storageLocationKindSchema)

type StorageLocationKindPage = z.output<typeof storageLocationKindPageSchema>

export { storageLocationKindPageSchema }
export type { StorageLocationKindPage }
