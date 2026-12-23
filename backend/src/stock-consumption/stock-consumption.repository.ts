import { Injectable } from '@nestjs/common'
import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { coalesce } from 'drizzle-pg-dialect/coalesce/coalesce'
import { eq, ne } from 'drizzle-pg-dialect/comparison/comparison'
import { eqAny } from 'drizzle-pg-dialect/eq-any/eq-any'
import { isNotNull, isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { now } from 'drizzle-pg-dialect/now/now'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictDoNothing, insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'

import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { ingredientUnitTable } from '../database/schema/ingredient-unit-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { shoppingItemTable } from '../database/schema/shopping-item-table.ts'
import { shoppingRecipeNeedTable } from '../database/schema/shopping-recipe-need-table.ts'
import { stockAdjustmentTable } from '../database/schema/stock-adjustment-table.ts'
import { stockConsumptionTable } from '../database/schema/stock-consumption-table.ts'
import { stockItemTable } from '../database/schema/stock-item-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { userIngredientPreferenceTable } from '../database/schema/user-ingredient-preference-table.ts'
import { Transactions } from '../database/transactions.ts'
import { stockLeft, withStockLeft } from '../stock/stock-left.ts'

import type { Adjustment } from './stock-consumption-calculation.ts'

type NewStockConsumption = typeof stockConsumptionTable.$inferInsert

@Injectable()
class StockConsumptionRepository {

  public constructor(private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // What is left of the batches of these ingredients, by best-before date, then oldest first.
  public async findBatches(userId: string, ingredientIds: string[], { lock }: { lock: boolean; }) {
    const query = this.transactions.current
      .select({ id: stockItemTable.id, ingredientId: stockItemTable.ingredientId, quantity: stockLeft, unitCode: stockItemTable.unitCode })
      .from(stockItemTable)
      .where(queryCondition(and(
        eq(stockItemTable.userId, userId),
        isNull(stockItemTable.deletedAt),
        withStockLeft,
        eqAny(stockItemTable.ingredientId, ingredientIds),
      )))
      .orderBy(sortKeys(asc(stockItemTable.bestBefore, { nulls: 'last' }), asc(stockItemTable.id)))

    return lock ? query.for('update', { of: stockItemTable }) : query
  }

  // A consumption, cancelled or not.
  public async findConsumption(id: string) {
    const [row] = await this.transactions.current
      .select({
        id: stockConsumptionTable.id,
        recipeId: stockConsumptionTable.recipeId,
        userId: stockConsumptionTable.userId,
        cancelledAt: stockConsumptionTable.cancelledAt,
        occurredAt: stockConsumptionTable.occurredAt,
      })
      .from(stockConsumptionTable)
      .where(queryCondition(eq(stockConsumptionTable.id, id)))

    return row
  }

  // Grams per unit of these ingredients, where known.
  public async findGramsPerUnit(ingredientIds: string[]) {
    return this.transactions.current
      .select({ ingredientId: ingredientUnitTable.ingredientId, gramsPerUnit: ingredientUnitTable.gramsPerUnit, unitCode: ingredientUnitTable.unitCode })
      .from(ingredientUnitTable)
      .where(queryCondition(and(eqAny(ingredientUnitTable.ingredientId, ingredientIds), isNotNull(ingredientUnitTable.gramsPerUnit))))
  }

  // Ingredients among these on the shopping list of the user by hand or from a recipe, and not removed.
  public async findListedIngredientIds(userId: string, ingredientIds: string[]) {
    const rows = await this.transactions.current
      .selectDistinct({ ingredientId: shoppingItemTable.ingredientId })
      .from(shoppingItemTable)
      .leftJoin(shoppingRecipeNeedTable, queryCondition(eq(shoppingRecipeNeedTable.shoppingItemId, shoppingItemTable.id)))
      .where(queryCondition(and(
        eq(shoppingItemTable.userId, userId),
        eqAny(shoppingItemTable.ingredientId, ingredientIds),
        or(and(eq(shoppingItemTable.added, true), ne(shoppingItemTable.addedStatus, 'REMOVED')), ne(shoppingRecipeNeedTable.status, 'REMOVED')),
      )))

    return new Set(rows.map(({ ingredientId }) => {
      return ingredientId
    }))
  }

  // A recipe, deleted or not.
  public async findRecipe(id: string) {
    const [row] = await this.transactions.current
      .select({ id: recipeTable.id, deletedAt: recipeTable.deletedAt, servings: recipeTable.servings })
      .from(recipeTable)
      .where(queryCondition(eq(recipeTable.id, id)))

    return row
  }

  // The ingredients of a recipe, in its order, with whether the user keeps each as a staple.
  public async findRecipeLines(userId: string, recipeId: string) {
    const preference = userIngredientPreferenceTable

    return this.transactions.current
      .select({
        ingredientId: recipeIngredientTable.ingredientId,
        name: ingredientTable.name,
        isStaple: coalesce(preference.isStaple, false),
        quantity: recipeIngredientTable.quantity,
        unitCode: recipeIngredientTable.unitCode,
      })
      .from(recipeIngredientTable)
      .innerJoin(ingredientTable, queryCondition(eq(ingredientTable.id, recipeIngredientTable.ingredientId)))
      .leftJoin(preference, queryCondition(and(eq(preference.ingredientId, ingredientTable.id), eq(preference.userId, userId))))
      .where(queryCondition(eq(recipeIngredientTable.recipeId, recipeId)))
      .orderBy(sortKeys(asc(recipeIngredientTable.position)))
  }

  public async findUnits() {
    return this.transactions.current
      .select({ code: unitTable.code, dimension: unitTable.dimension, toBase: unitTable.toBase })
      .from(unitTable)
  }

  public async insertAdjustments(stockConsumptionId: string, adjustments: Adjustment[]) {
    if (adjustments.length === 0) {
      return
    }

    await this.transactions.current
      .insert(stockAdjustmentTable)
      .values(insertValues(stockAdjustmentTable, adjustments.map((adjustment) => {
        return { ...adjustment, stockConsumptionId }
      })))
  }

  // `undefined` when the id is already taken.
  public async insertIfAbsent(consumption: NewStockConsumption) {
    const [row] = await this.transactions.current
      .insert(stockConsumptionTable)
      .values(insertValues(stockConsumptionTable, consumption))
      .onConflictDoNothing(conflictDoNothing(stockConsumptionTable, { target: stockConsumptionTable.id }))
      .returning({ id: stockConsumptionTable.id })

    return row?.id
  }

  public async knownIngredientIds(ids: string[]) {
    const rows = await this.transactions.current
      .select({ id: ingredientTable.id })
      .from(ingredientTable)
      .where(queryCondition(eqAny(ingredientTable.id, ids)))

    return new Set(rows.map(({ id }) => {
      return id
    }))
  }

  // Units not retired.
  public async knownUnitCodes(codes: string[]) {
    const rows = await this.transactions.current
      .select({ code: unitTable.code })
      .from(unitTable)
      .where(queryCondition(and(eqAny(unitTable.code, codes), isNull(unitTable.retiredAt))))

    return new Set(rows.map(({ code }) => {
      return code
    }))
  }

  // A cancelled consumption keeps the time of its first cancellation.
  public async markCancelled(id: string) {
    await this.transactions.current
      .update(stockConsumptionTable)
      .set(updateSet(stockConsumptionTable, { cancelledAt: now() }))
      .where(queryCondition(and(eq(stockConsumptionTable.id, id), isNull(stockConsumptionTable.cancelledAt))))
  }

}

export { StockConsumptionRepository }
