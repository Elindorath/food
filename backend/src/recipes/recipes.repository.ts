import { Injectable } from '@nestjs/common'
import { add } from 'drizzle-pg-dialect/arithmetic/arithmetic'
import { asc, desc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, lt } from 'drizzle-pg-dialect/comparison/comparison'
import { eqAny } from 'drizzle-pg-dialect/eq-any/eq-any'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { now } from 'drizzle-pg-dialect/now/now'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictDoNothing, insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'

import { DrizzleService } from '../database/drizzle.service.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { ingredientUnitTable } from '../database/schema/ingredient-unit-table.ts'
import { photoTable } from '../database/schema/photo-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeStepTable } from '../database/schema/recipe-step-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { savedRecipeTable } from '../database/schema/saved-recipe-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { Transactions } from '../database/transactions.ts'

import { queryBuilder, recipeSummarySelection } from './recipe-summary-selection.ts'

type ChangeableRecipeColumn = 'cookDuration' | 'description' | 'difficulty' | 'dishTypeCode' | 'photoId' | 'prepDuration' | 'servings' | 'title'

// Components in their order: positions start at 1.
type NewComponents = {
  ingredients: Array<Pick<typeof recipeIngredientTable.$inferInsert, 'ingredientId' | 'quantity' | 'unitCode'>>;
  steps: Array<Pick<typeof recipeStepTable.$inferInsert, 'duration' | 'instruction'>>;
}

type NewRecipe = typeof recipeTable.$inferInsert

// The columns of the recipe row a change may set; those left `undefined` are kept.
type RecipeChanges = { [Key in ChangeableRecipeColumn]?: NewRecipe[Key] | undefined }

const positionOf = (index: number) => {
  return index + 1
}

@Injectable()
export class RecipesRepository {

  public constructor(private readonly drizzleService: DrizzleService, private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // The recipe showing the photo is left without one.
  public async deletePhoto(id: string) {
    await this.transactions.current.delete(photoTable).where(queryCondition(eq(photoTable.id, id)))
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

    return { ingredients, recipe, steps }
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

  // Among the given references, those a new recipe may use: every ingredient, the units and dish types not retired.
  public async findUsableReferences({ dishTypeCodes, ingredientIds, unitCodes }: { dishTypeCodes: string[]; ingredientIds: string[]; unitCodes: string[]; }) {
    const transaction = this.transactions.current
    const listedIngredient = eqAny(ingredientTable.id, ingredientIds)
    const usableUnit = and(eqAny(unitTable.code, unitCodes), isNull(unitTable.retiredAt))
    const usableDishType = and(eqAny(dishTypeTable.code, dishTypeCodes), isNull(dishTypeTable.retiredAt))
    const ingredients = await transaction
      .select({ id: ingredientTable.id })
      .from(ingredientTable)
      .where(queryCondition(listedIngredient))
    const ingredientUnits = await transaction
      .select({ ingredientId: ingredientUnitTable.ingredientId, unitCode: ingredientUnitTable.unitCode })
      .from(ingredientUnitTable)
      .where(queryCondition(eqAny(ingredientUnitTable.ingredientId, ingredientIds)))
    const units = await transaction
      .select({ code: unitTable.code })
      .from(unitTable)
      .where(queryCondition(usableUnit))
    const dishTypes = await transaction
      .select({ code: dishTypeTable.code })
      .from(dishTypeTable)
      .where(queryCondition(usableDishType))

    return {
      dishTypeCodes: new Set(dishTypes.map(({ code }) => {
        return code
      })),
      ingredientIds: new Set(ingredients.map(({ id }) => {
        return id
      })),
      // `ingredientId:unitCode` for each unit an ingredient is measured in.
      ingredientUnits: new Set(ingredientUnits.map(({ ingredientId, unitCode }) => {
        return `${ingredientId}:${unitCode}`
      })),
      unitCodes: new Set(units.map(({ code }) => {
        return code
      })),
    }
  }

  public async insertComponents(recipeId: string, { ingredients, steps }: NewComponents) {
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

  // Whether the user sent the photo, and no recipe but `recipeId` shows it.
  public async isUsablePhoto(photoId: string, { recipeId, userId }: { recipeId: string | undefined; userId: string; }) {
    const [row] = await this.transactions.current
      .select({ recipeId: recipeTable.id })
      .from(photoTable)
      .leftJoin(recipeTable, queryCondition(eq(recipeTable.photoId, photoTable.id)))
      .where(queryCondition(and(eq(photoTable.id, photoId), eq(photoTable.createdByUserId, userId))))

    return row !== undefined && (row.recipeId === null || row.recipeId === recipeId)
  }

  // Marks the recipe deleted; a deleted recipe keeps the time of its first deletion.
  public async markDeleted(id: string) {
    await this.transactions.current
      .update(recipeTable)
      .set(updateSet(recipeTable, { deletedAt: now() }))
      .where(queryCondition(and(eq(recipeTable.id, id), isNull(recipeTable.deletedAt))))
  }

  // Replaces the lists given and keeps the others. Cooking methods are not among them.
  public async replaceComponents(recipeId: string, { ingredients, steps }: { [Key in keyof NewComponents]?: NewComponents[Key] | undefined }) {
    const transaction = this.transactions.current

    if (ingredients !== undefined) {
      await transaction.delete(recipeIngredientTable).where(queryCondition(eq(recipeIngredientTable.recipeId, recipeId)))
    }

    if (steps !== undefined) {
      await transaction.delete(recipeStepTable).where(queryCondition(eq(recipeStepTable.recipeId, recipeId)))
    }

    await this.insertComponents(recipeId, { ingredients: ingredients ?? [], steps: steps ?? [] })
  }

  // Writes `changes` and the next version if the recipe is still at `version`: returns that next version, or none.
  public async updateRoot(id: string, version: number, changes: RecipeChanges) {
    const [row] = await this.transactions.current
      .update(recipeTable)
      .set(updateSet(recipeTable, { ...changes, version: add(recipeTable.version, 1) }))
      .where(queryCondition(and(eq(recipeTable.id, id), eq(recipeTable.version, version))))
      .returning({ version: recipeTable.version })

    return row?.version
  }

}
