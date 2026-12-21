import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import { PageCursors } from '../common/api/page-cursors.ts'
import type { paginationSchema } from '../common/zod/pagination-schema.ts'

import { AisleKindsRepository } from './aisle-kinds.repository.ts'

import type { AisleKindPage } from './aisle-kind-schema.ts'

const positionSchema = z.object({ lastRank: z.int() })

@Injectable()
class AisleKindsService {

  public constructor(
    private readonly aisleKindsRepository: AisleKindsRepository,
    private readonly pageCursors: PageCursors,
  ) {
    // Dependencies are parameter properties.
  }

  public async list({ cursor, limit }: z.output<typeof paginationSchema>): Promise<AisleKindPage> {
    const position = this.pageCursors.read(cursor, positionSchema)
    const rows = await this.aisleKindsRepository.findPage({ afterRank: position?.lastRank, limit: limit + 1 })

    return this.pageCursors.page(rows, limit, (row) => {
      return { lastRank: row.rank }
    })
  }

}

export { AisleKindsService }
