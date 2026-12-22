import { createHash } from 'node:crypto'

import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import { PageCursors } from '../common/api/page-cursors.ts'

import { IngredientsRepository } from './ingredients.repository.ts'

import type { IngredientPage, IngredientQuery } from './ingredient-schema.ts'

// Identifies a set of ids in a cursor, whatever their order and repeats; empty without ids.
const digestOf = (ids: string[] | undefined) => {
  if (ids === undefined) {
    return ''
  }

  const sortedIds = [...new Set(ids)].toSorted((left, right) => {
    return left.localeCompare(right, 'en')
  })

  return createHash('sha256').update(sortedIds.join(','))
    .digest('base64url')
}

@Injectable()
class IngredientsService {

  public constructor(
    private readonly ingredientsRepository: IngredientsRepository,
    private readonly pageCursors: PageCursors,
  ) {
    // Dependencies are parameter properties.
  }

  public async search({ cursor, ids, limit, q = '' }: IngredientQuery): Promise<IngredientPage> {
    const idsDigest = digestOf(ids)
    // A cursor written for another search is refused.
    const positionSchema = z.object({ id: z.uuid(), name: z.string(), ids: z.literal(idsDigest), isPrefix: z.boolean(), q: z.literal(q) })
    const position = this.pageCursors.read(cursor, positionSchema)
    const rows = await this.ingredientsRepository.search({ ids, text: q }, { after: position, limit: limit + 1 })
    const { items, nextCursor } = this.pageCursors.page(rows, limit, (row) => {
      return { id: row.id, name: row.name, ids: idsDigest, isPrefix: row.isPrefix, q }
    })

    return {
      items: items.map((row) => {
        return { id: row.id, name: row.name, defaultAisleCode: row.defaultAisleCode, defaultUnitCode: row.defaultUnitCode }
      }),
      nextCursor,
    }
  }

}

export { IngredientsService }
