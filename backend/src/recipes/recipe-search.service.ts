import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { decimalSchema } from '../common/zod/decimal-schema.ts'
import { durationSchema } from '../common/zod/duration-schema.ts'

import { RecipeSearchRepository } from './recipe-search.repository.ts'
import { toRecipeSummary } from './recipe-summary-selection.ts'

import type { AsyncReturnType } from 'type-fest'

import type { RecipeSort } from './recipe-search.repository.ts'
import type { Diet, RecipeSearchPage, RecipeSearchQuery } from './recipe-search-schema.ts'

type Criteria = Omit<RecipeSearchQuery, 'cursor' | 'limit' | 'sort'>

type RecipeSearchRow = AsyncReturnType<RecipeSearchRepository['search']>[number]

// Highest diet rank of the ingredients each diet accepts: 0 vegan, 1 vegetarian, 2 pescatarian.
const MAX_DIET_RANK: { [D in Diet]: number } = { PESCATARIAN: 2, VEGAN: 0, VEGETARIAN: 1 }

// The criteria set, keys sorted: the same search gives the same key whatever the order of its parameters.
const searchKeyOf = (criteria: Criteria) => {
  const entries = Object.entries(criteria).filter(([, value]) => {
    return value !== undefined
  })

  return JSON.stringify(Object.fromEntries(entries.toSorted(([left], [right]) => {
    return left.localeCompare(right)
  })))
}

// A cursor written for other criteria or another sort is refused.
const positionSchemaOf = (criteria: Criteria, sort: RecipeSort) => {
  const search = { id: z.uuid(), search: z.literal(searchKeyOf(criteria), 'Cursor of another search') }

  return z.discriminatedUnion('sort', [
    z.object({ ...search, sort: z.literal('DURATION'), totalDuration: durationSchema }),
    z.object({ ...search, averageRating: decimalSchema().nullable(), sort: z.literal('RATING') }),
    z.object({ ...search, matched: z.int(), missing: z.int(), score: z.number(), sort: z.literal('RELEVANCE'), title: z.string() }),
  ]).refine((position) => {
    return position.sort === sort
  }, 'Cursor of another sort')
}

const positionOf = (row: RecipeSearchRow, criteria: Criteria, sort: RecipeSort) => {
  const search = { id: row.id, search: searchKeyOf(criteria) }

  return {
    DURATION: { ...search, sort, totalDuration: row.totalDuration.toString() },
    RATING: { ...search, averageRating: row.averageRating?.toString() ?? null, sort },
    RELEVANCE: { ...search, matched: row.matched, missing: row.missing, score: row.score, sort, title: row.title },
  }[sort]
}

@Injectable()
class RecipeSearchService {

  public constructor(
    private readonly recipeSearchRepository: RecipeSearchRepository,
    private readonly pageCursors: PageCursors,
  ) {
    // Dependencies are parameter properties.
  }

  public async search(principal: SessionPrincipal, { cursor, limit, sort, ...criteria }: RecipeSearchQuery): Promise<RecipeSearchPage> {
    const position = this.pageCursors.read(cursor, positionSchemaOf(criteria, sort))
    const { diet, q, ...filters } = criteria
    const searched = {
      ...filters,
      userId: principal.userId,
      maxDietRank: diet === undefined ? undefined : MAX_DIET_RANK[diet],
      text: q,
    }
    const [rows, total] = await Promise.all([
      this.recipeSearchRepository.search({ ...searched, sort }, { after: position, limit: limit + 1 }),
      this.recipeSearchRepository.count(searched),
    ])
    const { items, nextCursor } = this.pageCursors.page(rows, limit, (row) => {
      return positionOf(row, criteria, sort)
    })

    return {
      items: items.map((row) => {
        return { ...toRecipeSummary(row), missingIngredientCount: criteria.ingredientIds === undefined ? null : row.missing }
      }),
      nextCursor,
      total,
    }
  }

}

export { RecipeSearchService }
