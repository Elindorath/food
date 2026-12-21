import { Injectable } from '@nestjs/common'
import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, gt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'

import { DrizzleService } from '../database/drizzle.service.ts'
import { categoryTable } from '../database/schema/category-table.ts'

type CategoryPosition = { id: string; label: string; }

@Injectable()
class CategoriesRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // Categories not retired, by label, after `after`.
  public async findPage(page: { after: CategoryPosition | undefined; limit: number; }) {
    const { after } = page
    const { id, kind, label } = categoryTable
    const notRetired = isNull(categoryTable.retiredAt)
    const afterPosition = after === undefined ? undefined : or(gt(label, after.label), and(eq(label, after.label), gt(id, after.id)))

    return this.drizzleService.database
      .select({ id, kind, label })
      .from(categoryTable)
      .where(queryCondition(and(notRetired, afterPosition)))
      .orderBy(sortKeys(asc(label), asc(id)))
      .limit(page.limit)
  }

}

export { CategoriesRepository }
