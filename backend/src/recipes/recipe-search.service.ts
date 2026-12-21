import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import { PageCursors } from '../common/api/page-cursors.ts'
import { decimalSchema } from '../common/zod/decimal-schema.ts'
import { durationSchema } from '../common/zod/duration-schema.ts'

import { RecipeSearchRepository } from './recipe-search.repository.ts'
import { toRecipeSummary } from './recipe-summary-selection.ts'

import type { AsyncReturnType } from 'type-fest'

import type { RecipeSort } from './recipe-search.repository.ts'
import type { RecipeSearchPage, RecipeSearchQuery } from './recipe-search-schema.ts'

type RecipeSearchRow = AsyncReturnType<RecipeSearchRepository['search']>[number]

// A cursor written for another text or sort is refused.
const positionSchemaOf = (q: string, sort: RecipeSort) => {
  const search = { id: z.uuid(), q: z.literal(q) }

  return z.discriminatedUnion('sort', [
    z.object({ ...search, sort: z.literal('DURATION'), totalDuration: durationSchema }),
    z.object({ ...search, averageRating: decimalSchema().nullable(), sort: z.literal('RATING') }),
    z.object({ ...search, score: z.number(), sort: z.literal('RELEVANCE'), title: z.string() }),
  ]).refine((position) => {
    return position.sort === sort
  }, 'Cursor of another sort')
}

const positionOf = (row: RecipeSearchRow, q: string, sort: RecipeSort) => {
  const search = { id: row.id, q }

  return {
    DURATION: { ...search, sort, totalDuration: row.totalDuration.toString() },
    RATING: { ...search, averageRating: row.averageRating?.toString() ?? null, sort },
    RELEVANCE: { ...search, score: row.score, sort, title: row.title },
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

  public async search({ cursor, limit, q, sort }: RecipeSearchQuery): Promise<RecipeSearchPage> {
    const position = this.pageCursors.read(cursor, positionSchemaOf(q, sort))
    const [rows, total] = await Promise.all([
      this.recipeSearchRepository.search({ sort, text: q }, { after: position, limit: limit + 1 }),
      this.recipeSearchRepository.count(q),
    ])
    const { items, nextCursor } = this.pageCursors.page(rows, limit, (row) => {
      return positionOf(row, q, sort)
    })

    return {
      items: items.map((row) => {
        return toRecipeSummary(row)
      }),
      nextCursor,
      total,
    }
  }

}

export { RecipeSearchService }
