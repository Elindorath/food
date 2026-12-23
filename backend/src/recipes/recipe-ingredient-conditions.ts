import { eq, gt } from 'drizzle-pg-dialect/comparison/comparison'
import { eqAny } from 'drizzle-pg-dialect/eq-any/eq-any'
import { notExists } from 'drizzle-pg-dialect/exists/exists'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'

import { allergenTable } from '../database/schema/allergen-table.ts'
import { ingredientAllergenTable } from '../database/schema/ingredient-allergen-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { userIngredientPreferenceTable } from '../database/schema/user-ingredient-preference-table.ts'

import { queryBuilder } from './recipe-summary-selection.ts'

type FoodPreferenceCriteria = {
  excludedAllergens?: string[] | undefined;
  excludedIngredientIds?: string[] | undefined;
  maxDietRank?: number | undefined;
}

const ingredientsOfRecipe = eq(recipeIngredientTable.recipeId, recipeTable.id)

// Lines of the recipe whose ingredient is known to contain one of `allergenCodes`.
const allergenLinesOf = (allergenCodes: string[]) => {
  return queryBuilder.select({ recipeId: recipeIngredientTable.recipeId }).from(recipeIngredientTable)
    .innerJoin(ingredientAllergenTable, queryCondition(eq(ingredientAllergenTable.ingredientId, recipeIngredientTable.ingredientId)))
    .innerJoin(allergenTable, queryCondition(eq(allergenTable.id, ingredientAllergenTable.allergenId)))
    .where(queryCondition(and(ingredientsOfRecipe, eqAny(allergenTable.code, allergenCodes))))
}

// Lines of the recipe with one of `ingredientIds`.
const linesWith = (ingredientIds: string[]) => {
  return queryBuilder.select({ recipeId: recipeIngredientTable.recipeId }).from(recipeIngredientTable)
    .where(queryCondition(and(ingredientsOfRecipe, eqAny(recipeIngredientTable.ingredientId, ingredientIds))))
}

// The staple of the user that is the ingredient of the line, if any.
const stapleOfLine = (userId: string) => {
  return queryBuilder.select({ ingredientId: userIngredientPreferenceTable.ingredientId })
    .from(userIngredientPreferenceTable)
    .where(queryCondition(and(
      eq(userIngredientPreferenceTable.userId, userId),
      eq(userIngredientPreferenceTable.ingredientId, recipeIngredientTable.ingredientId),
      eq(userIngredientPreferenceTable.isStaple, true),
    )))
}

// The recipe is not one the food preferences leave out.
const suitsPreferences = ({ excludedAllergens, excludedIngredientIds, maxDietRank }: FoodPreferenceCriteria) => {
  return and(
    maxDietRank === undefined ? undefined : notExists(unsuitedLinesOf(maxDietRank)),
    excludedAllergens === undefined ? undefined : notExists(allergenLinesOf(excludedAllergens)),
    excludedIngredientIds === undefined ? undefined : notExists(linesWith(excludedIngredientIds)),
  )
}

// Lines of the recipe whose ingredient has a diet rank above `maxDietRank`, or none.
const unsuitedLinesOf = (maxDietRank: number) => {
  return queryBuilder.select({ recipeId: recipeIngredientTable.recipeId }).from(recipeIngredientTable)
    .innerJoin(ingredientTable, queryCondition(eq(ingredientTable.id, recipeIngredientTable.ingredientId)))
    .where(queryCondition(and(ingredientsOfRecipe, or(isNull(ingredientTable.dietRank), gt(ingredientTable.dietRank, maxDietRank)))))
}

export { ingredientsOfRecipe, linesWith, stapleOfLine, suitsPreferences }
export type { FoodPreferenceCriteria }
