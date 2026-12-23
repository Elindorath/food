import { Injectable } from '@nestjs/common'
import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, gt, gte, lt, lte } from 'drizzle-pg-dialect/comparison/comparison'
import { isNotNull, isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { now } from 'drizzle-pg-dialect/now/now'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictDoNothing, insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'

import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { mealPlanEntryTable } from '../database/schema/meal-plan-entry-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { Transactions } from '../database/transactions.ts'
import { recipeSummarySelection } from '../recipes/recipe-summary-selection.ts'

import type { SQL } from 'drizzle-orm'

import type { MealSlot } from './meal-plan-schema.ts'

type MealPlanPosition = { date: Temporal.PlainDate; id: string; rank: number; retired: boolean; slot: MealSlot; }

type NewMealPlanEntry = typeof mealPlanEntryTable.$inferInsert

// A retired dish type sorts its meals last in their slot, as the app does: its list of dish types leaves retired ones out.
const retiredDishType = isNotNull(dishTypeTable.retiredAt)

const mealPlanEntrySelection = {
  id: mealPlanEntryTable.id,
  userId: mealPlanEntryTable.userId,
  date: mealPlanEntryTable.date,
  deletedAt: mealPlanEntryTable.deletedAt,
  rank: dishTypeTable.rank,
  recipe: recipeSummarySelection,
  recipeDeletedAt: recipeTable.deletedAt,
  retired: retiredDishType,
  servings: mealPlanEntryTable.servings,
  slot: mealPlanEntryTable.slot,
}

// Meals by date, slot, dish type rank of their recipe, then id.
const afterPosition = (after: MealPlanPosition) => {
  const { id, date, slot } = mealPlanEntryTable
  const { rank } = dishTypeTable
  const afterRank = or(gt(rank, after.rank), and(eq(rank, after.rank), gt(id, after.id)))
  const afterRetired = or(gt(retiredDishType, after.retired), and(eq(retiredDishType, after.retired), afterRank))
  const afterSlot = or(gt(slot, after.slot), and(eq(slot, after.slot), afterRetired))

  return or(gt(date, after.date), and(eq(date, after.date), afterSlot))
}

@Injectable()
class MealPlanRepository {

  public constructor(private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  private selectEntries(condition: SQL | undefined) {
    return this.transactions.current
      .select(mealPlanEntrySelection)
      .from(mealPlanEntryTable)
      .innerJoin(recipeTable, queryCondition(eq(recipeTable.id, mealPlanEntryTable.recipeId)))
      .innerJoin(dishTypeTable, queryCondition(eq(dishTypeTable.code, recipeTable.dishTypeCode)))
      .where(queryCondition(condition))
  }

  // A meal, deleted or not.
  public async findEntry(id: string) {
    const [row] = await this.selectEntries(eq(mealPlanEntryTable.id, id))

    return row
  }

  // Live meals of the user from `from` to `to` included, of `recipeId` when given, after `after`.
  public async findPlanned(
    userId: string,
    { recipeId, from, to }: { from: Temporal.PlainDate; recipeId: string | undefined; to: Temporal.PlainDate; },
    page: { after: MealPlanPosition | undefined; limit: number; },
  ) {
    const { after } = page
    const { id, date, deletedAt, slot } = mealPlanEntryTable

    return this.selectEntries(and(
      eq(mealPlanEntryTable.userId, userId),
      isNull(deletedAt),
      gte(date, from),
      lte(date, to),
      recipeId === undefined ? undefined : eq(mealPlanEntryTable.recipeId, recipeId),
      after === undefined ? undefined : afterPosition(after),
    ))
      .orderBy(sortKeys(asc(date), asc(slot), asc(retiredDishType), asc(dishTypeTable.rank), asc(id)))
      .limit(page.limit)
  }

  // `undefined` when the id is already taken.
  public async insertIfAbsent(entry: NewMealPlanEntry) {
    const [row] = await this.transactions.current
      .insert(mealPlanEntryTable)
      .values(insertValues(mealPlanEntryTable, entry))
      .onConflictDoNothing(conflictDoNothing(mealPlanEntryTable, { target: mealPlanEntryTable.id }))
      .returning({ id: mealPlanEntryTable.id })

    return row?.id
  }

  public async isLiveRecipe(recipeId: string) {
    const [row] = await this.transactions.current
      .select({ id: recipeTable.id })
      .from(recipeTable)
      .where(queryCondition(and(eq(recipeTable.id, recipeId), isNull(recipeTable.deletedAt))))

    return row !== undefined
  }

  // Marks the meal deleted; a deleted meal keeps the time of its first deletion.
  public async markDeleted(id: string) {
    await this.transactions.current
      .update(mealPlanEntryTable)
      .set(updateSet(mealPlanEntryTable, { deletedAt: now() }))
      .where(queryCondition(and(eq(mealPlanEntryTable.id, id), isNull(mealPlanEntryTable.deletedAt))))
  }

  // Applied only to a live meal whose placement changed before `changedAt`.
  public async movePlacement(id: string, { changedAt, date, slot }: { changedAt: Temporal.Instant; date: Temporal.PlainDate; slot: MealSlot; }) {
    await this.transactions.current
      .update(mealPlanEntryTable)
      .set(updateSet(mealPlanEntryTable, { date, placementChangedAt: changedAt, slot }))
      .where(queryCondition(and(
        eq(mealPlanEntryTable.id, id),
        isNull(mealPlanEntryTable.deletedAt),
        lt(mealPlanEntryTable.placementChangedAt, changedAt),
      )))
  }

  // Applied only to a live meal whose servings changed before `changedAt`.
  public async setServings(id: string, { changedAt, servings }: { changedAt: Temporal.Instant; servings: number; }) {
    await this.transactions.current
      .update(mealPlanEntryTable)
      .set(updateSet(mealPlanEntryTable, { servings, servingsChangedAt: changedAt }))
      .where(queryCondition(and(
        eq(mealPlanEntryTable.id, id),
        isNull(mealPlanEntryTable.deletedAt),
        lt(mealPlanEntryTable.servingsChangedAt, changedAt),
      )))
  }

}

export { MealPlanRepository }
export type { MealPlanPosition }
