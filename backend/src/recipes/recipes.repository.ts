import { Injectable } from '@nestjs/common'
import { QueryBuilder } from 'drizzle-orm/pg-core'
import { asc, desc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { avg } from 'drizzle-pg-dialect/avg/avg'
import { eq, lt } from 'drizzle-pg-dialect/comparison/comparison'
import { count } from 'drizzle-pg-dialect/count/count'
import { eqAny } from 'drizzle-pg-dialect/eq-any/eq-any'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictDoNothing, insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { aggregateSubquery } from 'drizzle-pg-dialect/scalar-subquery/scalar-subquery'

import { DrizzleService } from '../database/drizzle.service.ts'
import { categoryTable } from '../database/schema/category-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { recipeCategoryTable } from '../database/schema/recipe-category-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeRatingTable } from '../database/schema/recipe-rating-table.ts'
import { recipeStepTable } from '../database/schema/recipe-step-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { savedRecipeTable } from '../database/schema/saved-recipe-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { Transactions } from '../database/transactions.ts'

const queryBuilder = new QueryBuilder({ casing: 'snake_case' })

// Computed per recipe from recipe_rating; the (recipe_id, user_id) primary key serves as index.
const ratingOfRecipe = eq(recipeRatingTable.recipeId, recipeTable.id)
// `null` while the recipe has no rating.
const averageRating = aggregateSubquery(
  queryBuilder
    .select({ value: avg(recipeRatingTable.value) })
    .from(recipeRatingTable)
    .where(queryCondition(ratingOfRecipe))
)
const ratingCount = aggregateSubquery(
  queryBuilder.select({ value: count() }).from(recipeRatingTable)
    .where(queryCondition(ratingOfRecipe))
)

const recipeSummarySelection = {
  id: recipeTable.id,
  averageRating,
  cookDuration: recipeTable.cookDuration,
  difficulty: recipeTable.difficulty,
  photoUrl: recipeTable.photoUrl,
  prepDuration: recipeTable.prepDuration,
  ratingCount,
  title: recipeTable.title,
}

// Components in their order: positions start at 1.
type NewComponents = {
  categoryIds: string[];
  ingredients: Array<Pick<typeof recipeIngredientTable.$inferInsert, 'ingredientId' | 'quantity' | 'unitCode'>>;
  steps: Array<Pick<typeof recipeStepTable.$inferInsert, 'duration' | 'instruction'>>;
}

type NewRecipe = typeof recipeTable.$inferInsert

const positionOf = (index: number) => {
  return index + 1
}

@Injectable()
export class RecipesRepository {

  public constructor(private readonly drizzleService: DrizzleService, private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // The recipe and its components in their order, deleted or not; no recipe, no document.
  public async findDocument(id: string) {
    const transaction = this.transactions.current
    const [recipe] = await transaction
      .select()
      .from(recipeTable)
      .where(queryCondition(eq(recipeTable.id, id)))

    if (recipe === undefined) {
      return recipe
    }

    const ingredients = await transaction
      .select({
        ingredientId: recipeIngredientTable.ingredientId,
        quantity: recipeIngredientTable.quantity,
        unitCode: recipeIngredientTable.unitCode,
      })
      .from(recipeIngredientTable)
      .where(queryCondition(eq(recipeIngredientTable.recipeId, id)))
      .orderBy(sortKeys(asc(recipeIngredientTable.position)))
    const steps = await transaction
      .select({ duration: recipeStepTable.duration, instruction: recipeStepTable.instruction })
      .from(recipeStepTable)
      .where(queryCondition(eq(recipeStepTable.recipeId, id)))
      .orderBy(sortKeys(asc(recipeStepTable.position)))
    const categories = await transaction
      .select({ categoryId: recipeCategoryTable.categoryId })
      .from(recipeCategoryTable)
      .where(queryCondition(eq(recipeCategoryTable.recipeId, id)))
      .orderBy(sortKeys(asc(recipeCategoryTable.categoryId)))
    const categoryIds = categories.map(({ categoryId }) => {
      return categoryId
    })

    return { categoryIds, ingredients, recipe, steps }
  }

  // Recipes the user wrote or saved, newest first, after `afterId`. A saved recipe its author deleted is left out.
  public async findSummariesOf(userId: string, page: { afterId: string | undefined; limit: number; }) {
    const savedRecipeIds = queryBuilder
      .select({ recipeId: savedRecipeTable.recipeId })
      .from(savedRecipeTable)
      .where(queryCondition(eq(savedRecipeTable.userId, userId)))
    const visible = or(eq(recipeTable.createdByUserId, userId), eqAny(recipeTable.id, savedRecipeIds))
    const afterPosition = page.afterId === undefined ? undefined : lt(recipeTable.id, page.afterId)
    const notDeleted = isNull(recipeTable.deletedAt)

    return this.drizzleService.database
      .select(recipeSummarySelection)
      .from(recipeTable)
      .where(queryCondition(and(notDeleted, visible, afterPosition)))
      .orderBy(sortKeys(desc(recipeTable.id)))
      .limit(page.limit)
  }

  // Among the given references, those a new recipe may use: every ingredient, the units and categories not retired.
  public async findUsableReferences({ categoryIds, ingredientIds, unitCodes }: { categoryIds: string[]; ingredientIds: string[]; unitCodes: string[]; }) {
    const transaction = this.transactions.current
    const listedIngredient = eqAny(ingredientTable.id, ingredientIds)
    const usableUnit = and(eqAny(unitTable.code, unitCodes), isNull(unitTable.retiredAt))
    const usableCategory = and(eqAny(categoryTable.id, categoryIds), isNull(categoryTable.retiredAt))
    const ingredients = await transaction
      .select({ id: ingredientTable.id })
      .from(ingredientTable)
      .where(queryCondition(listedIngredient))
    const units = await transaction
      .select({ code: unitTable.code })
      .from(unitTable)
      .where(queryCondition(usableUnit))
    const categories = await transaction
      .select({ id: categoryTable.id })
      .from(categoryTable)
      .where(queryCondition(usableCategory))

    return {
      categoryIds: new Set(categories.map(({ id }) => {
        return id
      })),
      ingredientIds: new Set(ingredients.map(({ id }) => {
        return id
      })),
      unitCodes: new Set(units.map(({ code }) => {
        return code
      })),
    }
  }

  public async insertComponents(recipeId: string, { categoryIds, ingredients, steps }: NewComponents) {
    const transaction = this.transactions.current

    if (ingredients.length > 0) {
      await transaction.insert(recipeIngredientTable).values(insertValues(recipeIngredientTable, ingredients.map((line, index) => {
        return { recipeId, ...line, position: positionOf(index) }
      })))
    }

    if (steps.length > 0) {
      await transaction.insert(recipeStepTable).values(insertValues(recipeStepTable, steps.map((step, index) => {
        return { recipeId, duration: step.duration, instruction: step.instruction, position: positionOf(index) }
      })))
    }

    if (categoryIds.length > 0) {
      await transaction.insert(recipeCategoryTable).values(insertValues(recipeCategoryTable, categoryIds.map((categoryId) => {
        return { categoryId, recipeId }
      })))
    }
  }

  // The id of the inserted recipe; none when a recipe already has `recipe.id`.
  public async insertIfAbsent(recipe: NewRecipe) {
    const [row] = await this.transactions.current
      .insert(recipeTable)
      .values(insertValues(recipeTable, recipe))
      .onConflictDoNothing(conflictDoNothing(recipeTable, { target: recipeTable.id }))
      .returning({ id: recipeTable.id })

    return row?.id
  }

}
