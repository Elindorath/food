import { Injectable } from '@nestjs/common'
import { eq, lt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictUpdate, excluded, insertValues } from 'drizzle-pg-dialect/row-values/row-values'

import { recipeRatingTable } from '../database/schema/recipe-rating-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { Transactions } from '../database/transactions.ts'
import { averageRating, ratingCount } from '../recipes/recipe-summary-selection.ts'

type RatingChange = { changedAt: Temporal.Instant; remark: string | null; value: number | null; }

@Injectable()
class RecipeRatingsRepository {

  public constructor(private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // The average of a live recipe and the rating of the user, undefined when the recipe is absent or deleted.
  public async findRating(userId: string, recipeId: string) {
    const [row] = await this.transactions.current
      .select({ averageRating, ratingCount, remark: recipeRatingTable.remark, value: recipeRatingTable.value })
      .from(recipeTable)
      .leftJoin(recipeRatingTable, queryCondition(and(eq(recipeRatingTable.recipeId, recipeTable.id), eq(recipeRatingTable.userId, userId))))
      .where(queryCondition(and(eq(recipeTable.id, recipeId), isNull(recipeTable.deletedAt))))

    return row
  }

  public async isLiveRecipe(recipeId: string) {
    const [row] = await this.transactions.current
      .select({ id: recipeTable.id })
      .from(recipeTable)
      .where(queryCondition(and(eq(recipeTable.id, recipeId), isNull(recipeTable.deletedAt))))

    return row !== undefined
  }

  // Applied only if more recent than the stored change, or if none was stored.
  public async setRating(userId: string, recipeId: string, { changedAt, remark, value }: RatingChange) {
    const proposed = excluded(recipeRatingTable)

    await this.transactions.current
      .insert(recipeRatingTable)
      .values(insertValues(recipeRatingTable, { recipeId, userId, changedAt, remark, value }))
      .onConflictDoUpdate(conflictUpdate(recipeRatingTable, {
        set: { changedAt: proposed.changedAt, remark: proposed.remark, value: proposed.value },
        setWhere: lt(recipeRatingTable.changedAt, proposed.changedAt),
        target: [recipeRatingTable.recipeId, recipeRatingTable.userId],
      }))
  }

}

export { RecipeRatingsRepository }
