import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import { PageCursors } from '../common/api/page-cursors.ts'
import type { paginationSchema } from '../common/zod/pagination-schema.ts'

import { CategoriesRepository } from './categories.repository.ts'

import type { CategoryPage } from './category-schema.ts'

const positionSchema = z.object({ id: z.uuid(), label: z.string() })

@Injectable()
class CategoriesService {

  public constructor(
    private readonly categoriesRepository: CategoriesRepository,
    private readonly pageCursors: PageCursors,
  ) {
    // Dependencies are parameter properties.
  }

  public async list({ cursor, limit }: z.output<typeof paginationSchema>): Promise<CategoryPage> {
    const after = this.pageCursors.read(cursor, positionSchema)
    const rows = await this.categoriesRepository.findPage({ after, limit: limit + 1 })

    return this.pageCursors.page(rows, limit, (row) => {
      return { id: row.id, label: row.label }
    })
  }

}

export { CategoriesService }
