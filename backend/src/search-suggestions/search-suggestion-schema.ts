import * as z from 'zod'

const MAX_QUERY_LENGTH = 100

/** Suggestions of each kind, at most. */
const SUGGESTION_LIMIT = 3

const searchSuggestionQuerySchema = z.object({
  q: z.string().trim()
    .min(1)
    .max(MAX_QUERY_LENGTH)
    .meta({ description: 'Text a word of the title or name starts with, case and accents ignored.' }),
})

const searchSuggestionsSchema = z.object({
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
  ingredients: z.array(z.object({ id: z.uuid(), name: z.string() }))
    .max(SUGGESTION_LIMIT)
    .meta({ description: `Ingredients of at least one live recipe, those whose name starts with the text first, then by name; ${SUGGESTION_LIMIT} at most.` }),
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
  recipes: z.array(z.object({ id: z.uuid(), title: z.string() }))
    .max(SUGGESTION_LIMIT)
    .meta({ description: `Live recipes, those whose title starts with the text first, then by title; ${SUGGESTION_LIMIT} at most.` }),
}).meta({ id: 'SearchSuggestions' })

type SearchSuggestionQuery = z.output<typeof searchSuggestionQuerySchema>
type SearchSuggestions = z.output<typeof searchSuggestionsSchema>

export { searchSuggestionQuerySchema, searchSuggestionsSchema, SUGGESTION_LIMIT }
export type { SearchSuggestionQuery, SearchSuggestions }
