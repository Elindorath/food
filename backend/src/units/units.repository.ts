import { Injectable } from '@nestjs/common'
import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { gt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'

import { DrizzleService } from '../database/drizzle.service.ts'
import { unitTable } from '../database/schema/unit-table.ts'

@Injectable()
class UnitsRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // Units not retired, by code, after `afterCode`.
  public async findPage(page: { afterCode: string | undefined; limit: number; }) {
    const notRetired = isNull(unitTable.retiredAt)
    const afterPosition = page.afterCode === undefined ? undefined : gt(unitTable.code, page.afterCode)

    return this.drizzleService.database
      .select({
        abbreviation: unitTable.abbreviation,
        code: unitTable.code,
        dimension: unitTable.dimension,
        label: unitTable.label,
        system: unitTable.system,
        toBase: unitTable.toBase,
      })
      .from(unitTable)
      .where(queryCondition(and(notRetired, afterPosition)))
      .orderBy(sortKeys(asc(unitTable.code)))
      .limit(page.limit)
  }

}

export { UnitsRepository }
