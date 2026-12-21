import { Injectable } from '@nestjs/common'
import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { gt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'

import { DrizzleService } from '../database/drizzle.service.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'

@Injectable()
class DishTypesRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // Dish types not retired, by rank, after `afterRank`.
  public async findPage(page: { afterRank: number | undefined; limit: number; }) {
    const notRetired = isNull(dishTypeTable.retiredAt)
    const afterPosition = page.afterRank === undefined ? undefined : gt(dishTypeTable.rank, page.afterRank)

    return this.drizzleService.database
      .select({
        code: dishTypeTable.code,
        imageUrl: dishTypeTable.imageUrl,
        label: dishTypeTable.label,
        rank: dishTypeTable.rank,
      })
      .from(dishTypeTable)
      .where(queryCondition(and(notRetired, afterPosition)))
      .orderBy(sortKeys(asc(dishTypeTable.rank)))
      .limit(page.limit)
  }

}

export { DishTypesRepository }
