import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import { PageCursors } from '../common/api/page-cursors.ts'
import { formatInstant } from '../common/zod/instant-schema.ts'

import { AdminRecipesRepository } from './admin-recipes.repository.ts'

import type { AdminRecipePage, AdminRecipeQuery } from './admin-recipe-schema.ts'

@Injectable()
class AdminRecipesService {

  public constructor(private readonly adminRecipesRepository: AdminRecipesRepository, private readonly pageCursors: PageCursors) {
    // Dependencies are parameter properties.
  }

  public async search({ authorId, cursor, limit, q }: AdminRecipeQuery): Promise<AdminRecipePage> {
    // A cursor written for another search is refused.
    const search = JSON.stringify({ authorId, q })
    const position = this.pageCursors.read(cursor, z.object({ id: z.uuid(), search: z.literal(search) }))
    const rows = await this.adminRecipesRepository.search({ authorId, text: q }, { afterId: position?.id, limit: limit + 1 })
    const { items, nextCursor } = this.pageCursors.page(rows, limit, ({ id }) => {
      return { id, search }
    })

    return {
      items: items.map(({ averageRating, createdAt, ...recipe }) => {
        return { ...recipe, createdAt: formatInstant(createdAt), ratingAverage: averageRating?.toNumber() ?? null }
      }),
      nextCursor,
    }
  }

}

export { AdminRecipesService }
