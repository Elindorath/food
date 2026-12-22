import { Injectable } from '@nestjs/common'
import { asc, desc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, gt, lt } from 'drizzle-pg-dialect/comparison/comparison'
import { eqAny } from 'drizzle-pg-dialect/eq-any/eq-any'
import { containsPattern, ilike, startsWithPattern } from 'drizzle-pg-dialect/like/like'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { unaccent } from 'drizzle-pg-dialect/unaccent/unaccent'

import { DrizzleService } from '../database/drizzle.service.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'

type IngredientPosition = { id: string; isPrefix: boolean; name: string; }

@Injectable()
class IngredientsRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // Ingredients among `ids` whose name contains `text`, case and accents ignored: those starting with it first, then by name, after `after`.
  public async search({ ids, text }: { ids: string[] | undefined; text: string; }, page: { after: IngredientPosition | undefined; limit: number; }) {
    const { after } = page
    const { id, name } = ingredientTable
    const unaccentedName = unaccent(name)
    const nameMatch = ilike(unaccentedName, unaccent(containsPattern(text)))
    const listed = ids === undefined ? undefined : eqAny(id, ids)
    const prefixMatch = ilike(unaccentedName, unaccent(startsWithPattern(text)))
    const afterName = after === undefined ? undefined : or(gt(name, after.name), and(eq(name, after.name), gt(id, after.id)))
    const afterPosition = after === undefined
      ? undefined
      : or(lt(prefixMatch, after.isPrefix), and(eq(prefixMatch, after.isPrefix), afterName))

    return this.drizzleService.database
      .select({ id, name, defaultAisleCode: ingredientTable.defaultAisleCode, defaultUnitCode: ingredientTable.defaultUnitCode, isPrefix: prefixMatch })
      .from(ingredientTable)
      .where(queryCondition(and(listed, nameMatch, afterPosition)))
      .orderBy(sortKeys(desc(prefixMatch), asc(name), asc(id)))
      .limit(page.limit)
  }

}

export { IngredientsRepository }
