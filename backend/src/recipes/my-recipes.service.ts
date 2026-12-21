import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import type { paginationSchema } from '../common/zod/pagination-schema.ts'

import { RecipesRepository } from './recipes.repository.ts'
import { toRecipeSummary } from './recipe-summary-selection.ts'

import type { RecipeSummaryPage } from './recipe-summary-schema.ts'

type Pagination = z.output<typeof paginationSchema>

const positionSchema = z.object({ lastId: z.uuid() })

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
