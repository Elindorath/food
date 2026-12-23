import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import { PageCursors } from '../common/api/page-cursors.ts'
import type { paginationSchema } from '../common/zod/pagination-schema.ts'
import { photoUrlOf } from '../photos/photo-url.ts'

import { DishTypesRepository } from './dish-types.repository.ts'

import type { DishTypePage } from './dish-type-schema.ts'

const positionSchema = z.object({ lastRank: z.int() })

@Injectable()
class DishTypesService {

  public constructor(
    private readonly dishTypesRepository: DishTypesRepository,
    private readonly pageCursors: PageCursors,
  ) {
    // Dependencies are parameter properties.
  }

  public async list({ cursor, limit }: z.output<typeof paginationSchema>): Promise<DishTypePage> {
    const position = this.pageCursors.read(cursor, positionSchema)
    const rows = await this.dishTypesRepository.findPage({ afterRank: position?.lastRank, limit: limit + 1 })

    const { items, nextCursor } = this.pageCursors.page(rows, limit, (row) => {
      return { lastRank: row.rank }
    })

    return {
      items: items.map(({ photoId, code, label, rank }) => {
        return { code, imageUrl: photoUrlOf(photoId, 'small'), label, rank }
      }),
      nextCursor,
    }
  }

}

export { DishTypesService }
