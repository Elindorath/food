import * as z from 'zod'

import { RECENT_SEARCH_LIMIT } from '../database/schema/user-recent-search-table.ts'

const MAX_QUERY_LENGTH = 100

const querySchema = z.string().trim()
  .min(1)
  .max(MAX_QUERY_LENGTH)

const recentSearchesSchema = z.object({
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
  queries: z.array(z.string()).max(RECENT_SEARCH_LIMIT)
    .meta({ description: `The texts searched by the caller, most recent first, ${RECENT_SEARCH_LIMIT} at most.` }),
}).meta({ id: 'RecentSearches' })

const recentSearchWriteSchema = z.strictObject({ query: querySchema }).meta({ id: 'RecentSearchWrite' })

const recentSearchParametersSchema = z.object({ query: querySchema })

type RecentSearchParameters = z.output<typeof recentSearchParametersSchema>
type RecentSearchWrite = z.output<typeof recentSearchWriteSchema>

export { recentSearchesSchema, recentSearchParametersSchema, recentSearchWriteSchema }
export type { RecentSearchParameters, RecentSearchWrite }
