import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import type { paginationSchema } from '../common/zod/pagination-schema.ts'

import { RecipesRepository } from './recipes.repository.ts'

import type { AsyncReturnType } from 'type-fest'

import type { RecipeSummary, RecipeSummaryPage } from './recipe-summary-schema.ts'

type Pagination = z.output<typeof paginationSchema>
type RecipeSummaryRow = AsyncReturnType<RecipesRepository['findSummariesOf']>[number]

const positionSchema = z.object({ lastId: z.uuid() })

const toRecipeSummary = (row: RecipeSummaryRow): RecipeSummary => {
  return {
    id: row.id,
    cookDuration: row.cookDuration.toString(),
    difficulty: row.difficulty,
    photoUrl: row.photoUrl,
    prepDuration: row.prepDuration.toString(),
    ratingAverage: row.averageRating?.toNumber() ?? null,
    ratingCount: row.ratingCount,
    title: row.title,
  }
}

@Injectable()
class MyRecipesService {

  public constructor(
    private readonly recipesRepository: RecipesRepository,
    private readonly pageCursors: PageCursors,
  ) {
    // Dependencies are parameter properties.
  }

  // Recipes the user wrote or saved, newest first.
  public async list(principal: SessionPrincipal, { cursor, limit }: Pagination): Promise<RecipeSummaryPage> {
    const position = this.pageCursors.read(cursor, positionSchema)
    const rows = await this.recipesRepository.findSummariesOf(principal.userId, { afterId: position?.lastId, limit: limit + 1 })
    const { items, nextCursor } = this.pageCursors.page(rows, limit, (row) => {
      return { lastId: row.id }
    })

    return {
      items: items.map((row) => {
        return toRecipeSummary(row)
      }),
      nextCursor,
    }
  }

}

export { MyRecipesService }
