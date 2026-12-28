import * as z from 'zod'

import { instantSchema, parseInstant } from '../common/zod/instant-schema.ts'
import { seasonMatchSchema } from '../recipes/season-match-schema.ts'

// What a recipe search of the caller starts from: `seasonMatch` null for no season filter.
const searchPreferencesSchema = z.object({
  // Null while the caller never changed them: the others are then the defaults.
  changedAt: instantSchema.nullable(),
  climateZoneCode: z.string(),
  seasonMatch: seasonMatchSchema.nullable(),
}).meta({ id: 'SearchPreferences' })

// `changedAt`, the client time of the change, decides between concurrent changes.
const searchPreferencesWriteSchema = z.strictObject({
  changedAt: instantSchema.transform(parseInstant),
  climateZoneCode: z.string().min(1),
  seasonMatch: seasonMatchSchema.nullable(),
}).meta({ id: 'SearchPreferencesWrite' })

type SearchPreferences = z.input<typeof searchPreferencesSchema>
type SearchPreferencesWrite = z.output<typeof searchPreferencesWriteSchema>

export { searchPreferencesSchema, searchPreferencesWriteSchema }
export type { SearchPreferences, SearchPreferencesWrite }
