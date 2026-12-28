import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { decimalSchema } from '../common/zod/decimal-schema.ts'
import { durationSchema } from '../common/zod/duration-schema.ts'
import { DEFAULT_CLIMATE_ZONE_CODE } from '../database/default-climate-zone-code.ts'

import { maxDietRankOf } from './food-preference-schema.ts'
import { RecipeSearchRepository } from './recipe-search.repository.ts'
import { toRecipeSummary } from './recipe-summary-selection.ts'

import type { AsyncReturnType } from 'type-fest'

import type { RecipeSort } from './recipe-search.repository.ts'
import type { RecipeSearchPage, RecipeSearchQuery } from './recipe-search-schema.ts'

type Criteria = Omit<RecipeSearchQuery, 'cursor' | 'limit' | 'sort'>

type RecipeSearchRow = AsyncReturnType<RecipeSearchRepository['search']>[number]

// The criteria set, keys sorted: the same search gives the same key whatever the order of its parameters.
const searchKeyOf = (criteria: Criteria) => {
  const entries = Object.entries(criteria).filter(([, value]) => {
    return value !== undefined
  })

  return JSON.stringify(Object.fromEntries(entries.toSorted(([left], [right]) => {
    return left.localeCompare(right)
  })))
}

// `climateZoneCode` and `seasonMatch` only qualify `seasonMonths`.
const seasonOf = ({ climateZoneCode, seasonMatch, seasonMonths }: Criteria) => {
  return seasonMonths === undefined
    ? undefined
    : { months: seasonMonths, shouldKeepUnseasonal: seasonMatch === 'NOT_OUT_OF_SEASON', zoneCode: climateZoneCode ?? DEFAULT_CLIMATE_ZONE_CODE }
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
    const { climateZoneCode, diet, q, seasonMatch, seasonMonths, ...filters } = criteria
    const searched = {
      ...filters,
      userId: principal.userId,
      maxDietRank: maxDietRankOf(diet),
      season: seasonOf({ climateZoneCode, seasonMatch, seasonMonths }),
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
