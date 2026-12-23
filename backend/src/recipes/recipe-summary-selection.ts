import { QueryBuilder } from 'drizzle-orm/pg-core'
import { avg } from 'drizzle-pg-dialect/avg/avg'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { count } from 'drizzle-pg-dialect/count/count'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { aggregateSubquery } from 'drizzle-pg-dialect/scalar-subquery/scalar-subquery'

import { recipeRatingTable } from '../database/schema/recipe-rating-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { photoUrlOf } from '../photos/photo-url.ts'

import type BigNumber from 'bignumber.js'

import type { RecipeSummary } from './recipe-summary-schema.ts'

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
// A removed rating keeps its row with a null value, which neither aggregate counts.
const ratingCount = aggregateSubquery(
  queryBuilder.select({ value: count(recipeRatingTable.value) }).from(recipeRatingTable)
    .where(queryCondition(ratingOfRecipe))
)

// Columns of a `RecipeSummary`, selected from `recipe`.
const recipeSummarySelection = {
  id: recipeTable.id,
  photoId: recipeTable.photoId,
  averageRating,
  cookDuration: recipeTable.cookDuration,
  difficulty: recipeTable.difficulty,
  dishTypeCode: recipeTable.dishTypeCode,
  prepDuration: recipeTable.prepDuration,
  ratingCount,
  title: recipeTable.title,
}

type RecipeSummaryRow = {
  averageRating: BigNumber | null;
  cookDuration: Temporal.Duration;
  difficulty: number;
  dishTypeCode: string;
  id: string;
  photoId: string | null;
  prepDuration: Temporal.Duration;
  ratingCount: number;
  title: string;
}

const toRecipeSummary = (row: RecipeSummaryRow): RecipeSummary => {
  return {
    id: row.id,
    cookDuration: row.cookDuration.toString(),
    difficulty: row.difficulty,
    dishTypeCode: row.dishTypeCode,
    photoUrl: photoUrlOf(row.photoId, 'small'),
    prepDuration: row.prepDuration.toString(),
    ratingAverage: row.averageRating?.toNumber() ?? null,
    ratingCount: row.ratingCount,
    title: row.title,
  }
}

export { averageRating, queryBuilder, ratingCount, recipeSummarySelection, toRecipeSummary }
