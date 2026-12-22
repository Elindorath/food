import { Injectable } from '@nestjs/common'
import { asc, desc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, gt, lt } from 'drizzle-pg-dialect/comparison/comparison'
import { eqAny } from 'drizzle-pg-dialect/eq-any/eq-any'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { containsPattern, ilike, startsWithPattern } from 'drizzle-pg-dialect/like/like'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { lower } from 'drizzle-pg-dialect/lower-upper/lower-upper'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { unaccent } from 'drizzle-pg-dialect/unaccent/unaccent'

import { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { ingredientUnitTable } from '../database/schema/ingredient-unit-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { Transactions } from '../database/transactions.ts'

import type { CreateIngredient } from './ingredient-schema.ts'

type IngredientPosition = { id: string; isPrefix: boolean; name: string; }

type NewIngredient = Pick<typeof ingredientTable.$inferInsert, 'createdByUserId' | 'defaultAisleCode' | 'defaultUnitCode' | 'id' | 'name'>

const ingredientColumns = {
  id: ingredientTable.id,
  name: ingredientTable.name,
  defaultAisleCode: ingredientTable.defaultAisleCode,
  defaultUnitCode: ingredientTable.defaultUnitCode,
}

@Injectable()
class IngredientsRepository {

  public constructor(
    private readonly drizzleService: DrizzleService,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  // The ingredient with its units, by its creator included.
  public async findById(id: string) {
    const transaction = this.transactions.current
    const [row] = await transaction
      .select({ ...ingredientColumns, createdByUserId: ingredientTable.createdByUserId })
      .from(ingredientTable)
      .where(queryCondition(eq(ingredientTable.id, id)))
    const units = await transaction
      .select({ unitCode: ingredientUnitTable.unitCode })
      .from(ingredientUnitTable)
      .where(queryCondition(eq(ingredientUnitTable.ingredientId, id)))
      .orderBy(sortKeys(asc(ingredientUnitTable.unitCode)))

    return row === undefined
      ? undefined
      : {
          ...row,
          unitCodes: units.map(({ unitCode }) => {
            return unitCode
          }),
        }
  }

  // The id of the ingredient named `name`, case and accents ignored.
  public async findIdByName(name: string) {
    const [row] = await this.transactions.current
      .select({ id: ingredientTable.id })
      .from(ingredientTable)
      .where(queryCondition(eq(lower(unaccent(ingredientTable.name)), lower(unaccent(name)))))
      .orderBy(sortKeys(asc(ingredientTable.id)))
      .limit(1)

    return row?.id
  }

  // The units of each ingredient, by code.
  public async findUnitCodes(ingredientIds: string[]) {
    const rows = await this.drizzleService.database
      .select({ ingredientId: ingredientUnitTable.ingredientId, unitCode: ingredientUnitTable.unitCode })
      .from(ingredientUnitTable)
      .where(queryCondition(eqAny(ingredientUnitTable.ingredientId, ingredientIds)))
      .orderBy(sortKeys(asc(ingredientUnitTable.unitCode)))

    return new Map(Map.groupBy(rows, ({ ingredientId }) => {
      return ingredientId
    }).entries()
      .map(([ingredientId, units]) => {
        return [ingredientId, units.map(({ unitCode }) => {
          return unitCode
        })] as const
      }))
  }

  // The codes of the units of `dimensions` that are not retired, and whether the aisle is known and not retired.
  public async findUsableReferences({ aisleCode, dimensions }: { aisleCode: string; dimensions: CreateIngredient['measures']; }) {
    const transaction = this.transactions.current
    const units = await transaction
      .select({ code: unitTable.code })
      .from(unitTable)
      .where(queryCondition(and(eqAny(unitTable.dimension, dimensions), isNull(unitTable.retiredAt))))
      .orderBy(sortKeys(asc(unitTable.code)))
    const aisles = await transaction
      .select({ code: aisleKindTable.code })
      .from(aisleKindTable)
      .where(queryCondition(and(eq(aisleKindTable.code, aisleCode), isNull(aisleKindTable.retiredAt))))

    return {
      isUsableAisle: aisles.length > 0,
      unitCodes: units.map(({ code }) => {
        return code
      }),
    }
  }

  // The id of the inserted ingredient; none when an ingredient already has its id or its name.
  public async insertIfAbsent(ingredient: NewIngredient) {
    const [row] = await this.transactions.current
      .insert(ingredientTable)
      .values(insertValues(ingredientTable, ingredient))
      .onConflictDoNothing()
      .returning({ id: ingredientTable.id })

    return row?.id
  }

  public async insertUnits(ingredientId: string, unitCodes: string[]) {
    await this.transactions.current
      .insert(ingredientUnitTable)
      .values(insertValues(ingredientUnitTable, unitCodes.map((unitCode) => {
        return { ingredientId, unitCode }
      })))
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
      .select({ ...ingredientColumns, isPrefix: prefixMatch })
      .from(ingredientTable)
      .where(queryCondition(and(listed, nameMatch, afterPosition)))
      .orderBy(sortKeys(desc(prefixMatch), asc(name), asc(id)))
      .limit(page.limit)
  }

}

export { IngredientsRepository }
