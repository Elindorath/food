import { Injectable } from '@nestjs/common'
import { add } from 'drizzle-pg-dialect/arithmetic/arithmetic'
import { asc, desc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { eq, gt, gte, lt, lte } from 'drizzle-pg-dialect/comparison/comparison'
import { count } from 'drizzle-pg-dialect/count/count'
import { eqAny, neAll } from 'drizzle-pg-dialect/eq-any/eq-any'
import { exists, notExists } from 'drizzle-pg-dialect/exists/exists'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { containsPattern, ilike } from 'drizzle-pg-dialect/like/like'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { aggregateSubquery } from 'drizzle-pg-dialect/scalar-subquery/scalar-subquery'
import { unaccent } from 'drizzle-pg-dialect/unaccent/unaccent'
import { wordSimilar, wordSimilarity } from 'drizzle-pg-dialect/word-similarity/word-similarity'

import { DrizzleService } from '../database/drizzle.service.ts'
import { allergenTable } from '../database/schema/allergen-table.ts'
import { ingredientAllergenTable } from '../database/schema/ingredient-allergen-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { userIngredientPreferenceTable } from '../database/schema/user-ingredient-preference-table.ts'

import { averageRating, queryBuilder, recipeSummarySelection } from './recipe-summary-selection.ts'

import type BigNumber from 'bignumber.js'
import type { SQL } from 'drizzle-orm'

type Condition = SQL<boolean | null>

// Every criterion is optional; without any, the search reads every live recipe.
type RecipeSearchCriteria = {
  userId: string;
  dishTypeCodes?: string[] | undefined;
  excludedAllergens?: string[] | undefined;
  excludedIngredientIds?: string[] | undefined;
  ingredientIds?: string[] | undefined;
  maxDietRank?: number | undefined;
  maxDifficulty?: number | undefined;
  maxTotalDuration?: Temporal.Duration | undefined;
  minRating?: number | undefined;
  requiredIngredientIds?: string[] | undefined;
  text?: string | undefined;
}

type RecipeSearchPosition =
  | { averageRating: BigNumber | null; id: string; sort: 'RATING'; }
  | { id: string; matched: number; missing: number; score: number; sort: 'RELEVANCE'; title: string; }
  | { id: string; sort: 'DURATION'; totalDuration: Temporal.Duration; }

type RecipeSort = RecipeSearchPosition['sort']

const totalDuration = add(recipeTable.prepDuration, recipeTable.cookDuration)

const ingredientsOfRecipe = eq(recipeIngredientTable.recipeId, recipeTable.id)

// Accents are ignored on both sides; no index serves `unaccent(title)`, so the search reads the whole table.
const textMatchOf = (text: string) => {
  const unaccentedTitle = unaccent(recipeTable.title)
  const contained = unaccent(containsPattern(text))

  return or(
    wordSimilar(unaccent(text), unaccentedTitle),
    ilike(unaccentedTitle, contained),
    ilike(unaccent(recipeTable.description), contained),
  )
}

// Lines of the recipe whose ingredient has a diet rank above `maxDietRank`, or none.
const unsuitedLinesOf = (maxDietRank: number) => {
  return queryBuilder.select({ recipeId: recipeIngredientTable.recipeId }).from(recipeIngredientTable)
    .innerJoin(ingredientTable, queryCondition(eq(ingredientTable.id, recipeIngredientTable.ingredientId)))
    .where(queryCondition(and(ingredientsOfRecipe, or(isNull(ingredientTable.dietRank), gt(ingredientTable.dietRank, maxDietRank)))))
}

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

// Ingredients of the recipe among `ingredientIds`.
const matchedOf = (ingredientIds: string[]) => {
  return aggregateSubquery(
    queryBuilder.select({ value: count() }).from(recipeIngredientTable)
      .where(queryCondition(and(ingredientsOfRecipe, eqAny(recipeIngredientTable.ingredientId, ingredientIds))))
  )
}

// Ingredients of the recipe neither among `ingredientIds` nor staples of the user.
const missingOf = (ingredientIds: string[], userId: string) => {
  const staple = queryBuilder.select({ ingredientId: userIngredientPreferenceTable.ingredientId })
    .from(userIngredientPreferenceTable)
    .where(queryCondition(and(
      eq(userIngredientPreferenceTable.userId, userId),
      eq(userIngredientPreferenceTable.ingredientId, recipeIngredientTable.ingredientId),
      eq(userIngredientPreferenceTable.isStaple, true),
    )))

  return aggregateSubquery(
    queryBuilder.select({ value: count() }).from(recipeIngredientTable)
      .where(queryCondition(and(ingredientsOfRecipe, neAll(recipeIngredientTable.ingredientId, ingredientIds), notExists(staple))))
  )
}

// Conditions of the recipe itself: dish type, duration, difficulty and rating.
const recipeConditionOf = ({ dishTypeCodes, maxDifficulty, maxTotalDuration, minRating }: RecipeSearchCriteria) => {
  return and(
    dishTypeCodes === undefined ? undefined : eqAny(recipeTable.dishTypeCode, dishTypeCodes),
    maxTotalDuration === undefined ? undefined : lte(totalDuration, maxTotalDuration),
    maxDifficulty === undefined ? undefined : lte(recipeTable.difficulty, maxDifficulty),
    minRating === undefined ? undefined : gte(averageRating, new Decimal(minRating)),
  )
}

// Conditions on the ingredients of the recipe.
const ingredientConditionOf = ({ excludedAllergens, excludedIngredientIds, ingredientIds, maxDietRank, requiredIngredientIds = [] }: RecipeSearchCriteria) => {
  return and(
    ingredientIds === undefined ? undefined : exists(linesWith(ingredientIds)),
    ...requiredIngredientIds.map((ingredientId) => {
      return exists(linesWith([ingredientId]))
    }),
    maxDietRank === undefined ? undefined : notExists(unsuitedLinesOf(maxDietRank)),
    excludedAllergens === undefined ? undefined : notExists(allergenLinesOf(excludedAllergens)),
    excludedIngredientIds === undefined ? undefined : notExists(linesWith(excludedIngredientIds)),
  )
}

/*
 * Without a text, `score` is that of an empty text, the same for every recipe; without ingredients, `matched` is 0
 * and `missing` counts every ingredient but the staples. Neither then sorts nor filters.
 */
const searchOf = (criteria: RecipeSearchCriteria) => {
  const { userId, ingredientIds, text } = criteria
  const chosen = ingredientIds ?? []
  const condition = and(
    isNull(recipeTable.deletedAt),
    text === undefined ? undefined : textMatchOf(text),
    recipeConditionOf(criteria),
    ingredientConditionOf(criteria),
  )

  return {
    condition,
    hasIngredients: ingredientIds !== undefined,
    hasText: text !== undefined,
    matched: matchedOf(chosen),
    missing: missingOf(chosen, userId),
    score: wordSimilarity(unaccent(text ?? ''), unaccent(recipeTable.title)),
  }
}

type Search = ReturnType<typeof searchOf>

@Injectable()
class RecipeSearchRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // Live recipes `search` reads.
  public async count(criteria: RecipeSearchCriteria) {
    const [row] = await this.drizzleService.database
      .select({ total: count() })
      .from(recipeTable)
      .where(queryCondition(searchOf(criteria).condition))

    return row?.total ?? 0
  }

  /*
   * Live recipes whose title resembles `text` or whose title or description contains it, case and accents ignored,
   * that have at least one of `ingredientIds` and all of `requiredIngredientIds`, and that no other criterion leaves
   * out, after `after`, which has the position of a row of the same `sort`:
   * - RELEVANCE: by decreasing number of `ingredientIds` in the recipe, then by increasing number of missing ones,
   *   then by decreasing word similarity of `text` in the title, then by title;
   * - DURATION: by increasing preparation and cooking duration;
   * - RATING: by decreasing average rating, unrated recipes last.
   * Ties are broken by id.
   */
  public async search(criteria: RecipeSearchCriteria & { sort: RecipeSort; }, page: { after: RecipeSearchPosition | undefined; limit: number; }) {
    const search = searchOf(criteria)
    const { matched, missing, score } = search
    const { id } = recipeTable
    const { after } = page
    const keys: { [Sort in RecipeSort]: [SQL, ...SQL[]] } = {
      DURATION: [asc(totalDuration), asc(id)],
      RATING: [desc(averageRating, { nulls: 'last' }), asc(id)],
      RELEVANCE: relevanceKeys(search),
    }

    return this.drizzleService.database
      .select({ ...recipeSummarySelection, matched, missing, score, totalDuration })
      .from(recipeTable)
      .where(queryCondition(and(search.condition, after === undefined ? undefined : afterPosition(after, search))))
      .orderBy(sortKeys(...keys[criteria.sort]))
      .limit(page.limit)
  }

}

function afterPosition(after: RecipeSearchPosition, search: Search) {
  const afterId = gt(recipeTable.id, after.id)

  switch (after.sort) {
    case 'DURATION': {
      return or(gt(totalDuration, after.totalDuration), and(eq(totalDuration, after.totalDuration), afterId))
    }
    case 'RATING': {
      return after.averageRating === null
        ? and(isNull(averageRating), afterId)
        : or(lt(averageRating, after.averageRating), isNull(averageRating), and(eq(averageRating, after.averageRating), afterId))
    }
    case 'RELEVANCE': {
      return afterRelevance(after, search)
    }
  }
}

// Each key, from the last: past the position on it, or equal to it and past the position on the keys after it.
function afterRelevance(after: Extract<RecipeSearchPosition, { sort: 'RELEVANCE'; }>, { hasIngredients, hasText, matched, missing, score }: Search) {
  const keys: Array<{ beyond: Condition; same: Condition; }> = [
    ...(hasIngredients
      ? [
          { beyond: lt(matched, after.matched), same: eq(matched, after.matched) },
          { beyond: gt(missing, after.missing), same: eq(missing, after.missing) },
        ]
      : []),
    ...(hasText ? [{ beyond: lt(score, after.score), same: eq(score, after.score) }] : []),
    { beyond: gt(recipeTable.title, after.title), same: eq(recipeTable.title, after.title) },
  ]

  return keys.reduceRight<Condition>((rest, { beyond, same }) => {
    return or(beyond, and(same, rest))
  }, gt(recipeTable.id, after.id))
}

function relevanceKeys({ hasIngredients, hasText, matched, missing, score }: Search): [SQL, ...SQL[]] {
  const byTitle: [SQL, SQL] = [asc(recipeTable.title), asc(recipeTable.id)]
  const byText: [SQL, ...SQL[]] = hasText ? [desc(score), ...byTitle] : byTitle

  return hasIngredients ? [desc(matched), asc(missing), ...byText] : byText
}

export { RecipeSearchRepository }
export type { RecipeSearchCriteria, RecipeSearchPosition, RecipeSort }
