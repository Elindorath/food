import { Injectable } from '@nestjs/common'
import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { gt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'

import { DrizzleService } from '../database/drizzle.service.ts'
import { storageLocationKindTable } from '../database/schema/storage-location-kind-table.ts'

@Injectable()
class StorageLocationKindsRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // Storage location kinds not retired, by rank, after `afterRank`.
  public async findPage(page: { afterRank: number | undefined; limit: number; }) {
    const notRetired = isNull(storageLocationKindTable.retiredAt)
    const afterPosition = page.afterRank === undefined ? undefined : gt(storageLocationKindTable.rank, page.afterRank)

    return this.drizzleService.database
      .select({
        code: storageLocationKindTable.code,
        label: storageLocationKindTable.label,
        rank: storageLocationKindTable.rank,
      })
      .from(storageLocationKindTable)
      .where(queryCondition(and(notRetired, afterPosition)))
      .orderBy(sortKeys(asc(storageLocationKindTable.rank)))
      .limit(page.limit)
  }

}

export { StorageLocationKindsRepository }
