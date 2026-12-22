import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import { PageCursors } from '../common/api/page-cursors.ts'
import type { paginationSchema } from '../common/zod/pagination-schema.ts'

import { StorageLocationKindsRepository } from './storage-location-kinds.repository.ts'

import type { StorageLocationKindPage } from './storage-location-kind-schema.ts'

const positionSchema = z.object({ lastRank: z.int() })

@Injectable()
class StorageLocationKindsService {

  public constructor(
    private readonly storageLocationKindsRepository: StorageLocationKindsRepository,
    private readonly pageCursors: PageCursors,
  ) {
    // Dependencies are parameter properties.
  }

  public async list({ cursor, limit }: z.output<typeof paginationSchema>): Promise<StorageLocationKindPage> {
    const position = this.pageCursors.read(cursor, positionSchema)
    const rows = await this.storageLocationKindsRepository.findPage({ afterRank: position?.lastRank, limit: limit + 1 })

    return this.pageCursors.page(rows, limit, (row) => {
      return { lastRank: row.rank }
    })
  }

}

export { StorageLocationKindsService }
