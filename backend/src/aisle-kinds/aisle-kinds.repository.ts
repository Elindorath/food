import { Injectable } from '@nestjs/common'
import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { gt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'

import { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'

@Injectable()
class AisleKindsRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // Aisle kinds not retired, by rank, after `afterRank`.
  public async findPage(page: { afterRank: number | undefined; limit: number; }) {
    const notRetired = isNull(aisleKindTable.retiredAt)
    const afterPosition = page.afterRank === undefined ? undefined : gt(aisleKindTable.rank, page.afterRank)

    return this.drizzleService.database
      .select({
        code: aisleKindTable.code,
        defaultStorageLocationCode: aisleKindTable.defaultStorageLocationCode,
        label: aisleKindTable.label,
        rank: aisleKindTable.rank,
      })
      .from(aisleKindTable)
      .where(queryCondition(and(notRetired, afterPosition)))
      .orderBy(sortKeys(asc(aisleKindTable.rank)))
      .limit(page.limit)
  }

}

export { AisleKindsRepository }
