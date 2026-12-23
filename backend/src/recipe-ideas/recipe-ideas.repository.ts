import { Injectable } from '@nestjs/common'
import { asc, desc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, gt, lte } from 'drizzle-pg-dialect/comparison/comparison'
import { count } from 'drizzle-pg-dialect/count/count'
import { exists, notExists } from 'drizzle-pg-dialect/exists/exists'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { aggregateSubquery } from 'drizzle-pg-dialect/scalar-subquery/scalar-subquery'

import { DrizzleService } from '../database/drizzle.service.ts'
import { cookingSessionTable } from '../database/schema/cooking-session-table.ts'
import { mealPlanEntryTable } from '../database/schema/meal-plan-entry-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { stockConsumptionTable } from '../database/schema/stock-consumption-table.ts'
import { stockItemTable } from '../database/schema/stock-item-table.ts'
import { ingredientsOfRecipe, stapleOfLine, suitsPreferences } from '../recipes/recipe-ingredient-conditions.ts'
import type { FoodPreferenceCriteria } from '../recipes/recipe-ingredient-conditions.ts'
import { averageRating, queryBuilder, recipeSummarySelection } from '../recipes/recipe-summary-selection.ts'
import { withStockLeft } from '../stock/stock-left.ts'

type RecipeIdeaCriteria = FoodPreferenceCriteria & {
  cookedAfter: Temporal.Instant;
  expiringUntil: Temporal.PlainDate;
  plannedAfter: Temporal.PlainDate;
  userId: string;
}

// Batches of the user in stock whose ingredient is that of the line, to use by `expiringUntil` if given.
const batchesOfLine = (userId: string, expiringUntil?: Temporal.PlainDate) => {
  return queryBuilder.select({ id: stockItemTable.id }).from(stockItemTable)
    .where(queryCondition(and(
      eq(stockItemTable.userId, userId),
      eq(stockItemTable.ingredientId, recipeIngredientTable.ingredientId),
      isNull(stockItemTable.deletedAt),
      withStockLeft,
      expiringUntil === undefined ? undefined : lte(stockItemTable.bestBefore, expiringUntil),
    )))
}

// Ingredients of the recipe the user has in a batch to use by `expiringUntil`.
const expiringOf = ({ userId, expiringUntil }: RecipeIdeaCriteria) => {
  return aggregateSubquery(
    queryBuilder.select({ value: count() }).from(recipeIngredientTable)
      .where(queryCondition(and(ingredientsOfRecipe, exists(batchesOfLine(userId, expiringUntil)))))
  )
}

// Ingredients of the recipe neither in stock nor staples of the user.
const missingOf = ({ userId }: RecipeIdeaCriteria) => {
  return aggregateSubquery(
    queryBuilder.select({ value: count() }).from(recipeIngredientTable)
      .where(queryCondition(and(ingredientsOfRecipe, notExists(batchesOfLine(userId)), notExists(stapleOfLine(userId)))))
  )
}

// Finished cooking sessions of the recipe after `cookedAfter`.
const finishedSessionsOf = ({ userId, cookedAfter }: RecipeIdeaCriteria) => {
  return queryBuilder.select({ id: cookingSessionTable.id }).from(cookingSessionTable)
    .where(queryCondition(and(
      eq(cookingSessionTable.userId, userId),
      eq(cookingSessionTable.recipeId, recipeTable.id),
      gt(cookingSessionTable.finishedAt, cookedAfter),
    )))
}

// What cooking the recipe took from the stock after `cookedAfter`, unless undone.
const consumptionsOf = ({ userId, cookedAfter }: RecipeIdeaCriteria) => {
  return queryBuilder.select({ id: stockConsumptionTable.id }).from(stockConsumptionTable)
    .where(queryCondition(and(
      eq(stockConsumptionTable.userId, userId),
      eq(stockConsumptionTable.recipeId, recipeTable.id),
      isNull(stockConsumptionTable.cancelledAt),
      gt(stockConsumptionTable.occurredAt, cookedAfter),
    )))
}

// Meals of the recipe planned after `plannedAfter`, those to come included.
const mealsOf = ({ userId, plannedAfter }: RecipeIdeaCriteria) => {
  return queryBuilder.select({ id: mealPlanEntryTable.id }).from(mealPlanEntryTable)
    .where(queryCondition(and(
      eq(mealPlanEntryTable.userId, userId),
      eq(mealPlanEntryTable.recipeId, recipeTable.id),
      isNull(mealPlanEntryTable.deletedAt),
      gt(mealPlanEntryTable.date, plannedAfter),
    )))
}

@Injectable()
class RecipeIdeasRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  /*
   * Live recipes the food preferences keep, neither cooked after `cookedAfter` nor planned after `plannedAfter`: by
   * decreasing number of ingredients to use by `expiringUntil`, then by increasing number of missing ones, then by
   * decreasing average rating, unrated recipes last, then by id.
   */
  public async find(criteria: RecipeIdeaCriteria, limit: number) {
    return this.drizzleService.database
      .select(recipeSummarySelection)
      .from(recipeTable)
      .where(queryCondition(and(
        isNull(recipeTable.deletedAt),
        suitsPreferences(criteria),
        notExists(finishedSessionsOf(criteria)),
        notExists(consumptionsOf(criteria)),
        notExists(mealsOf(criteria)),
      )))
      .orderBy(sortKeys(
        desc(expiringOf(criteria)),
        asc(missingOf(criteria)),
        desc(averageRating, { nulls: 'last' }),
        asc(recipeTable.id),
      ))
      .limit(limit)
  }

}

export { RecipeIdeasRepository }
export type { RecipeIdeaCriteria }
