import { Injectable } from '@nestjs/common'
import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { gt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'

import { DrizzleService } from '../database/drizzle.service.ts'
import { climateZoneTable } from '../database/schema/climate-zone-table.ts'

@Injectable()
class ClimateZonesRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // Climate zones not retired, by code, after `afterCode`.
  public async findPage(page: { afterCode: string | undefined; limit: number; }) {
    const notRetired = isNull(climateZoneTable.retiredAt)
    const afterPosition = page.afterCode === undefined ? undefined : gt(climateZoneTable.code, page.afterCode)

    return this.drizzleService.database
      .select({ code: climateZoneTable.code, label: climateZoneTable.label })
      .from(climateZoneTable)
      .where(queryCondition(and(notRetired, afterPosition)))
      .orderBy(sortKeys(asc(climateZoneTable.code)))
      .limit(page.limit)
  }

}

export { ClimateZonesRepository }
