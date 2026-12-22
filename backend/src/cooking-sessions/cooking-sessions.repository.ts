import { Injectable } from '@nestjs/common'
import { desc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, lt, ne } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { now } from 'drizzle-pg-dialect/now/now'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictDoNothing, insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'

import { cookingSessionTable } from '../database/schema/cooking-session-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeStepTable } from '../database/schema/recipe-step-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { Transactions } from '../database/transactions.ts'

import type { SQL } from 'drizzle-orm'

type NewCookingSession = typeof cookingSessionTable.$inferInsert

type Progress = {
  changedAt: Temporal.Instant;
  checkedIngredientIds: string[];
  checkedStepPositions: number[];
  recipeVersion: number;
}

const cookingSessionSelection = {
  id: cookingSessionTable.id,
  recipeId: cookingSessionTable.recipeId,
  userId: cookingSessionTable.userId,
  abandonedAt: cookingSessionTable.abandonedAt,
  checkedIngredientIds: cookingSessionTable.checkedIngredientIds,
  checkedStepPositions: cookingSessionTable.checkedStepPositions,
  currentRecipeVersion: recipeTable.version,
  finishedAt: cookingSessionTable.finishedAt,
  recipeVersion: cookingSessionTable.recipeVersion,
  servings: cookingSessionTable.servings,
}

const inProgress = and(isNull(cookingSessionTable.finishedAt), isNull(cookingSessionTable.abandonedAt))

@Injectable()
class CookingSessionsRepository {

  public constructor(private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  private selectSessions(condition: SQL | undefined) {
    return this.transactions.current
      .select(cookingSessionSelection)
      .from(cookingSessionTable)
      .innerJoin(recipeTable, queryCondition(eq(recipeTable.id, cookingSessionTable.recipeId)))
      .where(queryCondition(condition))
  }

  // Marks the session in progress abandoned.
  public async abandon(id: string) {
    await this.transactions.current
      .update(cookingSessionTable)
      .set(updateSet(cookingSessionTable, { abandonedAt: now() }))
      .where(queryCondition(and(eq(cookingSessionTable.id, id), inProgress)))
  }

  // The latest session in progress of the user for the recipe.
  public async findInProgress(userId: string, recipeId: string) {
    const [row] = await this.selectSessions(and(eq(cookingSessionTable.userId, userId), eq(cookingSessionTable.recipeId, recipeId), inProgress))
      .orderBy(sortKeys(desc(cookingSessionTable.id)))
      .limit(1)

    return row
  }

  // A live recipe, with the ingredients and step positions of its current version.
  public async findLiveRecipe(id: string) {
    const [recipe] = await this.transactions.current
      .select({ version: recipeTable.version })
      .from(recipeTable)
      .where(queryCondition(and(eq(recipeTable.id, id), isNull(recipeTable.deletedAt))))

    if (recipe === undefined) {
      return undefined
    }

    const ingredients = await this.transactions.current
      .select({ ingredientId: recipeIngredientTable.ingredientId })
      .from(recipeIngredientTable)
      .where(queryCondition(eq(recipeIngredientTable.recipeId, id)))
    const steps = await this.transactions.current
      .select({ position: recipeStepTable.position })
      .from(recipeStepTable)
      .where(queryCondition(eq(recipeStepTable.recipeId, id)))

    return {
      ingredientIds: new Set(ingredients.map(({ ingredientId }) => {
        return ingredientId
      })),
      stepPositions: new Set(steps.map(({ position }) => {
        return position
      })),
      version: recipe.version,
    }
  }

  // A session, ended or not.
  public async findSession(id: string) {
    const [row] = await this.selectSessions(eq(cookingSessionTable.id, id))

    return row
  }

  // Marks the session in progress finished at `finishedAt`.
  public async finish(id: string, finishedAt: Temporal.Instant) {
    await this.transactions.current
      .update(cookingSessionTable)
      .set(updateSet(cookingSessionTable, { finishedAt }))
      .where(queryCondition(and(eq(cookingSessionTable.id, id), inProgress)))
  }

  // `undefined` when the id is already taken.
  public async insertIfAbsent(session: NewCookingSession) {
    const [row] = await this.transactions.current
      .insert(cookingSessionTable)
      .values(insertValues(cookingSessionTable, session))
      .onConflictDoNothing(conflictDoNothing(cookingSessionTable, { target: cookingSessionTable.id }))
      .returning({ id: cookingSessionTable.id })

    return row?.id
  }

  // Applied to a session in progress whose checks never changed, changed before `changedAt`, or were made for another version.
  public async setProgress(id: string, { changedAt, checkedIngredientIds, checkedStepPositions, recipeVersion }: Progress) {
    await this.transactions.current
      .update(cookingSessionTable)
      .set(updateSet(cookingSessionTable, { checkedIngredientIds, checkedStepPositions, progressChangedAt: changedAt, recipeVersion }))
      .where(queryCondition(and(
        eq(cookingSessionTable.id, id),
        inProgress,
        or(
          isNull(cookingSessionTable.progressChangedAt),
          lt(cookingSessionTable.progressChangedAt, changedAt),
          ne(cookingSessionTable.recipeVersion, recipeVersion),
        ),
      )))
  }

}

export { CookingSessionsRepository }
