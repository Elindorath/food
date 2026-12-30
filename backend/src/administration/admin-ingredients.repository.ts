import { Injectable } from '@nestjs/common'
import { add } from 'drizzle-pg-dialect/arithmetic/arithmetic'
import { asc, desc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, gt, lt, ne } from 'drizzle-pg-dialect/comparison/comparison'
import { eqAny } from 'drizzle-pg-dialect/eq-any/eq-any'
import { exists } from 'drizzle-pg-dialect/exists/exists'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { containsPattern, ilike, startsWithPattern } from 'drizzle-pg-dialect/like/like'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { lower } from 'drizzle-pg-dialect/lower-upper/lower-upper'
import { now } from 'drizzle-pg-dialect/now/now'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'
import { unaccent } from 'drizzle-pg-dialect/unaccent/unaccent'

import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { allergenTable } from '../database/schema/allergen-table.ts'
import { ingredientAllergenTable } from '../database/schema/ingredient-allergen-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { ingredientUnitTable } from '../database/schema/ingredient-unit-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { shoppingItemTable } from '../database/schema/shopping-item-table.ts'
import { stockItemTable } from '../database/schema/stock-item-table.ts'
import { Transactions } from '../database/transactions.ts'
import { queryBuilder } from '../recipes/recipe-summary-selection.ts'

import type { AdminIngredientQuery, AllergenPresence } from './admin-ingredient-schema.ts'

type EditableColumns = Pick<
  typeof ingredientTable.$inferInsert,
  'carbs' | 'defaultAisleCode' | 'defaultUnitCode' | 'dietRank' | 'fat' | 'fiber' | 'kcal' | 'kind' | 'name' | 'protein'
>

type IngredientChanges = { [Column in keyof EditableColumns]?: EditableColumns[Column] | undefined }

type IngredientFilters = Pick<AdminIngredientQuery, 'aisleCode' | 'kind' | 'toReview'>

type IngredientPosition = { id: string; isPrefix: boolean; name: string; }

const uncertainAllergens = queryBuilder.select({ allergenId: ingredientAllergenTable.allergenId }).from(ingredientAllergenTable)
  .where(queryCondition(and(eq(ingredientAllergenTable.ingredientId, ingredientTable.id), eq(ingredientAllergenTable.isCertain, false))))

// What an ingredient to review lacks.
const reviewConditions = {
  ALLERGENS: exists(uncertainAllergens),
  DIET: isNull(ingredientTable.dietRank),
  NUTRITION: or(
    isNull(ingredientTable.kcal),
    isNull(ingredientTable.protein),
    isNull(ingredientTable.carbs),
    isNull(ingredientTable.fat),
    isNull(ingredientTable.fiber),
  ),
}

const ingredientColumns = {
  id: ingredientTable.id,
  name: ingredientTable.name,
  sourceFoodId: ingredientTable.sourceFoodId,
  carbs: ingredientTable.carbs,
  curatedAt: ingredientTable.curatedAt,
  defaultAisleCode: ingredientTable.defaultAisleCode,
  defaultUnitCode: ingredientTable.defaultUnitCode,
  dietRank: ingredientTable.dietRank,
  fat: ingredientTable.fat,
  fiber: ingredientTable.fiber,
  kcal: ingredientTable.kcal,
  kind: ingredientTable.kind,
  protein: ingredientTable.protein,
  version: ingredientTable.version,
}

// Every method runs in a transaction of `Transactions`, which gives an ingredient and its components from one snapshot.
@Injectable()
class AdminIngredientsRepository {

  public constructor(private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  public async delete(id: string) {
    await this.transactions.current.delete(ingredientTable).where(queryCondition(eq(ingredientTable.id, id)))
  }

  // The allergens the ingredients contain, or may contain.
  public async findAllergens(ingredientIds: string[]) {
    return this.transactions.current
      .select({ ingredientId: ingredientAllergenTable.ingredientId, code: allergenTable.code, isCertain: ingredientAllergenTable.isCertain })
      .from(ingredientAllergenTable)
      .innerJoin(allergenTable, queryCondition(eq(allergenTable.id, ingredientAllergenTable.allergenId)))
      .where(queryCondition(eqAny(ingredientAllergenTable.ingredientId, ingredientIds)))
  }

  public async findById(id: string) {
    const [row] = await this.transactions.current
      .select(ingredientColumns)
      .from(ingredientTable)
      .where(queryCondition(eq(ingredientTable.id, id)))

    return row
  }

  // The units of the ingredients, by code.
  public async findUnits(ingredientIds: string[]) {
    return this.transactions.current
      .select({ ingredientId: ingredientUnitTable.ingredientId, unitCode: ingredientUnitTable.unitCode })
      .from(ingredientUnitTable)
      .where(queryCondition(eqAny(ingredientUnitTable.ingredientId, ingredientIds)))
      .orderBy(sortKeys(asc(ingredientUnitTable.unitCode)))
  }

  // Whether another ingredient has the name, case and accents ignored.
  public async isNameTaken(name: string, exceptId: string) {
    const rows = await this.transactions.current
      .select({ id: ingredientTable.id })
      .from(ingredientTable)
      .where(queryCondition(and(eq(lower(unaccent(ingredientTable.name)), lower(unaccent(name))), ne(ingredientTable.id, exceptId))))
      .limit(1)

    return rows.length > 0
  }

  public async isUsableAisle(code: string) {
    const rows = await this.transactions.current
      .select({ code: aisleKindTable.code })
      .from(aisleKindTable)
      .where(queryCondition(and(eq(aisleKindTable.code, code), isNull(aisleKindTable.retiredAt))))

    return rows.length > 0
  }

  // Whether a recipe, deleted ones included, a stock or a shopping list has the ingredient.
  public async isUsed(id: string) {
    const { current } = this.transactions

    for (const table of [recipeIngredientTable, stockItemTable, shoppingItemTable]) {
      // eslint-disable-next-line no-await-in-loop -- One connection runs the statements of a transaction one by one.
      const rows = await current.select({ ingredientId: table.ingredientId }).from(table)
        .where(queryCondition(eq(table.ingredientId, id)))
        .limit(1)

      if (rows.length > 0) {
        return true
      }
    }

    return false
  }

  // Whether the ingredient exists. Locked, nothing starts to use it until the end of the transaction.
  public async lock(id: string) {
    const rows = await this.transactions.current
      .select({ id: ingredientTable.id })
      .from(ingredientTable)
      .where(queryCondition(eq(ingredientTable.id, id)))
      .for('update')

    return rows.length > 0
  }

  // The names that contain `text`, case and accents ignored: those starting with it first, then by name, after `after`.
  public async search(text: string, { aisleCode, kind, toReview }: IngredientFilters, page: { after: IngredientPosition | undefined; limit: number; }) {
    const { after } = page
    const { id, name } = ingredientTable
    const unaccentedName = unaccent(name)
    const prefixMatch = ilike(unaccentedName, unaccent(startsWithPattern(text)))
    const afterName = after === undefined ? undefined : or(gt(name, after.name), and(eq(name, after.name), gt(id, after.id)))
    const afterPosition = after === undefined
      ? undefined
      : or(lt(prefixMatch, after.isPrefix), and(eq(prefixMatch, after.isPrefix), afterName))
    const filters = [
      ilike(unaccentedName, unaccent(containsPattern(text))),
      aisleCode === undefined ? undefined : eq(ingredientTable.defaultAisleCode, aisleCode),
      kind === undefined ? undefined : eq(ingredientTable.kind, kind),
      toReview === undefined ? undefined : reviewConditions[toReview],
      afterPosition,
    ]

    return this.transactions.current
      .select({ ...ingredientColumns, isPrefix: prefixMatch })
      .from(ingredientTable)
      .where(queryCondition(and(...filters)))
      .orderBy(sortKeys(desc(prefixMatch), asc(name), asc(id)))
      .limit(page.limit)
  }

  public async setAllergen(ingredientId: string, code: string, presence: AllergenPresence) {
    const { current } = this.transactions
    const [allergen] = await current.select({ id: allergenTable.id }).from(allergenTable)
      .where(queryCondition(eq(allergenTable.code, code)))

    if (allergen === undefined) {
      throw new Error(`The allergen ${code} is not in the database: run the seed.`)
    }

    await current.delete(ingredientAllergenTable)
      .where(queryCondition(and(eq(ingredientAllergenTable.ingredientId, ingredientId), eq(ingredientAllergenTable.allergenId, allergen.id))))

    // Without a line, the ingredient does not contain the allergen.
    if (presence !== 'ABSENT') {
      await current.insert(ingredientAllergenTable).values(insertValues(ingredientAllergenTable, { allergenId: allergen.id, ingredientId, isCertain: presence === 'PRESENT' }))
    }
  }

  // Writes `changes` and the next version if the ingredient is still at `version`. Returns whether it was.
  public async updateRoot(id: string, version: number, changes: IngredientChanges) {
    const rows = await this.transactions.current
      .update(ingredientTable)
      .set(updateSet(ingredientTable, { ...changes, curatedAt: now(), version: add(ingredientTable.version, 1) }))
      .where(queryCondition(and(eq(ingredientTable.id, id), eq(ingredientTable.version, version))))
      .returning({ version: ingredientTable.version })

    return rows.length > 0
  }

}

export { AdminIngredientsRepository }
