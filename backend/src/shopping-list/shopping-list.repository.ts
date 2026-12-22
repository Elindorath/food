import { Injectable } from '@nestjs/common'
import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { coalesce } from 'drizzle-pg-dialect/coalesce/coalesce'
import { eq, gte, lt, lte } from 'drizzle-pg-dialect/comparison/comparison'
import { eqAny } from 'drizzle-pg-dialect/eq-any/eq-any'
import { isNotNull, isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { onConflictDoSelect } from 'drizzle-pg-dialect/on-conflict-do-select/on-conflict-do-select'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictDoNothing, conflictUpdate, excluded, insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'

import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { ingredientUnitTable } from '../database/schema/ingredient-unit-table.ts'
import { mealPlanEntryTable } from '../database/schema/meal-plan-entry-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { shoppingItemSourceTable } from '../database/schema/shopping-item-source-table.ts'
import { shoppingItemTable } from '../database/schema/shopping-item-table.ts'
import { stockItemTable } from '../database/schema/stock-item-table.ts'
import { storageLocationKindTable } from '../database/schema/storage-location-kind-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { userIngredientPreferenceTable } from '../database/schema/user-ingredient-preference-table.ts'
import { Transactions } from '../database/transactions.ts'
import { stockLeft, withStockLeft } from '../stock/stock-left.ts'

import type BigNumber from 'bignumber.js'

import type { ShoppingStatus } from './shopping-list-calculation.ts'

type AddedWrite = { changedAt: Temporal.Instant; quantity: BigNumber | null; unitCode: string | null; }

type NewStockItem = typeof stockItemTable.$inferInsert

type SourceWrite = { changedAt: Temporal.Instant; mealPlanEntryId: string; quantity: BigNumber; status: ShoppingStatus; unitCode: string; }

@Injectable()
class ShoppingListRepository {

  public constructor(private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // The item of the user for the ingredient, created when absent.
  public async ensureItem(userId: string, ingredientId: string) {
    const [row] = await onConflictDoSelect(
      this.transactions.current.insert(shoppingItemTable).values(insertValues(shoppingItemTable, { ingredientId, userId })),
      shoppingItemTable,
      { target: [shoppingItemTable.userId, shoppingItemTable.ingredientId] },
    ).returning({ id: shoppingItemTable.id })

    if (row === undefined) {
      throw new Error('An insert with `on conflict do select` returns a row')
    }

    return row.id
  }

  // Needs added by hand and not deleted.
  public async findAdded(userId: string) {
    return this.transactions.current
      .select({
        ingredientId: shoppingItemTable.ingredientId,
        quantity: shoppingItemTable.addedQuantity,
        status: shoppingItemTable.addedStatus,
        unitCode: shoppingItemTable.addedUnitCode,
      })
      .from(shoppingItemTable)
      .where(queryCondition(and(eq(shoppingItemTable.userId, userId), eq(shoppingItemTable.added, true))))
  }

  // What the user decided about the needs of these meals.
  public async findCoverages(userId: string, mealPlanEntryIds: string[]) {
    return this.transactions.current
      .select({
        ingredientId: shoppingItemTable.ingredientId,
        mealPlanEntryId: shoppingItemSourceTable.mealPlanEntryId,
        quantity: shoppingItemSourceTable.quantity,
        status: shoppingItemSourceTable.status,
        unitCode: shoppingItemSourceTable.unitCode,
      })
      .from(shoppingItemSourceTable)
      .innerJoin(shoppingItemTable, queryCondition(eq(shoppingItemTable.id, shoppingItemSourceTable.shoppingItemId)))
      .where(queryCondition(and(eq(shoppingItemTable.userId, userId), eqAny(shoppingItemSourceTable.mealPlanEntryId, mealPlanEntryIds))))
  }

  // Grams per unit of these ingredients, where known.
  public async findGramsPerUnit(ingredientIds: string[]) {
    return this.transactions.current
      .select({ ingredientId: ingredientUnitTable.ingredientId, gramsPerUnit: ingredientUnitTable.gramsPerUnit, unitCode: ingredientUnitTable.unitCode })
      .from(ingredientUnitTable)
      .where(queryCondition(and(eqAny(ingredientUnitTable.ingredientId, ingredientIds), isNotNull(ingredientUnitTable.gramsPerUnit))))
  }

  // These ingredients with the user's preferences: default unit, staple.
  public async findIngredients(userId: string, ingredientIds: string[]) {
    const preference = userIngredientPreferenceTable

    return this.transactions.current
      .select({
        id: ingredientTable.id,
        name: ingredientTable.name,
        aisleCode: ingredientTable.defaultAisleCode,
        aisleRank: aisleKindTable.rank,
        staple: coalesce(preference.isStaple, false),
        unitCode: coalesce(preference.defaultUnitCode, ingredientTable.defaultUnitCode),
      })
      .from(ingredientTable)
      .innerJoin(aisleKindTable, queryCondition(eq(aisleKindTable.code, ingredientTable.defaultAisleCode)))
      .leftJoin(preference, queryCondition(and(eq(preference.ingredientId, ingredientTable.id), eq(preference.userId, userId))))
      .where(queryCondition(eqAny(ingredientTable.id, ingredientIds)))
  }

  // Recipe lines of the live meals of the user from `from` to `to` included.
  public async findMealNeeds(userId: string, { from, to }: { from: Temporal.PlainDate; to: Temporal.PlainDate; }) {
    return this.transactions.current
      .select({
        ingredientId: recipeIngredientTable.ingredientId,
        mealPlanEntryId: mealPlanEntryTable.id,
        recipeId: recipeTable.id,
        date: mealPlanEntryTable.date,
        mealServings: mealPlanEntryTable.servings,
        quantity: recipeIngredientTable.quantity,
        recipeServings: recipeTable.servings,
        recipeTitle: recipeTable.title,
        slot: mealPlanEntryTable.slot,
        unitCode: recipeIngredientTable.unitCode,
      })
      .from(mealPlanEntryTable)
      .innerJoin(recipeTable, queryCondition(eq(recipeTable.id, mealPlanEntryTable.recipeId)))
      .innerJoin(recipeIngredientTable, queryCondition(eq(recipeIngredientTable.recipeId, recipeTable.id)))
      .where(queryCondition(and(
        eq(mealPlanEntryTable.userId, userId),
        isNull(mealPlanEntryTable.deletedAt),
        gte(mealPlanEntryTable.date, from),
        lte(mealPlanEntryTable.date, to),
      )))
  }

  // Meals of the user among these, deleted or not.
  public async findOwnMealIds(userId: string, mealPlanEntryIds: string[]) {
    const rows = await this.transactions.current
      .select({ id: mealPlanEntryTable.id })
      .from(mealPlanEntryTable)
      .where(queryCondition(and(eq(mealPlanEntryTable.userId, userId), eqAny(mealPlanEntryTable.id, mealPlanEntryIds))))

    return new Set(rows.map(({ id }) => {
      return id
    }))
  }

  // What is left of the batches of these ingredients in the stock of the user.
  public async findStock(userId: string, ingredientIds: string[]) {
    return this.transactions.current
      .select({ ingredientId: stockItemTable.ingredientId, quantity: stockLeft, unitCode: stockItemTable.unitCode })
      .from(stockItemTable)
      .where(queryCondition(and(
        eq(stockItemTable.userId, userId),
        isNull(stockItemTable.deletedAt),
        withStockLeft,
        eqAny(stockItemTable.ingredientId, ingredientIds),
      )))
      .orderBy(sortKeys(asc(stockItemTable.id)))
  }

  // The owner of a batch, deleted or not.
  public async findStockItemOwner(id: string) {
    const [row] = await this.transactions.current
      .select({ userId: stockItemTable.userId })
      .from(stockItemTable)
      .where(queryCondition(eq(stockItemTable.id, id)))

    return row?.userId
  }

  public async findUnits() {
    return this.transactions.current
      .select({ code: unitTable.code, dimension: unitTable.dimension, toBase: unitTable.toBase })
      .from(unitTable)
  }

  // `false` when the id is already taken.
  public async insertStockItemIfAbsent(item: NewStockItem) {
    const rows = await this.transactions.current
      .insert(stockItemTable)
      .values(insertValues(stockItemTable, item))
      .onConflictDoNothing(conflictDoNothing(stockItemTable, { target: stockItemTable.id }))
      .returning({ id: stockItemTable.id })

    return rows.length > 0
  }

  public async isIngredient(ingredientId: string) {
    const [row] = await this.transactions.current
      .select({ id: ingredientTable.id })
      .from(ingredientTable)
      .where(queryCondition(eq(ingredientTable.id, ingredientId)))

    return row !== undefined
  }

  // Known codes among these.
  public async knownLocationCodes(locationCodes: string[]) {
    const rows = await this.transactions.current
      .select({ code: storageLocationKindTable.code })
      .from(storageLocationKindTable)
      .where(queryCondition(and(eqAny(storageLocationKindTable.code, locationCodes), isNull(storageLocationKindTable.retiredAt))))

    return new Set(rows.map(({ code }) => {
      return code
    }))
  }

  // Known codes among these.
  public async knownUnitCodes(unitCodes: string[]) {
    const rows = await this.transactions.current
      .select({ code: unitTable.code })
      .from(unitTable)
      .where(queryCondition(eqAny(unitTable.code, unitCodes)))

    return new Set(rows.map(({ code }) => {
      return code
    }))
  }

  /*
   * Applied only if more recent than the stored need added by hand. A need removed before comes back to buy.
   * `true` when applied.
   */
  public async setAdded(itemId: string, { changedAt, quantity, unitCode }: AddedWrite) {
    const rows = await this.transactions.current
      .update(shoppingItemTable)
      .set(updateSet(shoppingItemTable, { added: true, addedChangedAt: changedAt, addedQuantity: quantity, addedUnitCode: unitCode }))
      .where(queryCondition(and(
        eq(shoppingItemTable.id, itemId),
        or(isNull(shoppingItemTable.addedChangedAt), lt(shoppingItemTable.addedChangedAt, changedAt)),
      )))
      .returning({ id: shoppingItemTable.id })

    return rows.length > 0
  }

  /*
   * Applied only if more recent than the stored status. Setting `PENDING` undoes only `undone`: undoing a check leaves
   * a removal made since.
   */
  public async setAddedStatus(itemId: string, { changedAt, status, undone }: { changedAt: Temporal.Instant; status: ShoppingStatus; undone?: ShoppingStatus | undefined; }) {
    await this.transactions.current
      .update(shoppingItemTable)
      .set(updateSet(shoppingItemTable, { addedStatus: status, addedStatusChangedAt: changedAt }))
      .where(queryCondition(and(
        eq(shoppingItemTable.id, itemId),
        or(isNull(shoppingItemTable.addedStatusChangedAt), lt(shoppingItemTable.addedStatusChangedAt, changedAt)),
        undone === undefined ? undefined : eq(shoppingItemTable.addedStatus, undone),
      )))
  }

  // Each need is written only if more recent than the stored one; setting `PENDING` undoes only `undone`.
  public async setSources(itemId: string, sources: SourceWrite[], undone?: ShoppingStatus) {
    if (sources.length === 0) {
      return
    }

    const proposed = excluded(shoppingItemSourceTable)

    await this.transactions.current
      .insert(shoppingItemSourceTable)
      .values(insertValues(shoppingItemSourceTable, sources.map((source) => {
        return { ...source, shoppingItemId: itemId }
      })))
      .onConflictDoUpdate(conflictUpdate(shoppingItemSourceTable, {
        set: { changedAt: proposed.changedAt, quantity: proposed.quantity, status: proposed.status, unitCode: proposed.unitCode },
        setWhere: and(
          lt(shoppingItemSourceTable.changedAt, proposed.changedAt),
          undone === undefined ? undefined : eq(shoppingItemSourceTable.status, undone),
        ),
        target: [shoppingItemSourceTable.shoppingItemId, shoppingItemSourceTable.mealPlanEntryId],
      }))
  }

}

export { ShoppingListRepository }
export type { SourceWrite }
