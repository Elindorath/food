import { Injectable } from '@nestjs/common'
import * as z from 'zod'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { decimalSchema } from '../common/zod/decimal-schema.ts'
import { durationSchema } from '../common/zod/duration-schema.ts'

import { RecipeSearchRepository } from './recipe-search.repository.ts'
import { toRecipeSummary } from './recipe-summary-selection.ts'

import type { AsyncReturnType } from 'type-fest'

import type { RecipeSort } from './recipe-search.repository.ts'
import type { Diet, RecipeSearchPage, RecipeSearchQuery } from './recipe-search-schema.ts'

type Criteria = Pick<RecipeSearchQuery, 'diet' | 'excludedAllergens' | 'excludedIngredientIds' | 'ingredientIds' | 'q'>

type RecipeSearchRow = AsyncReturnType<RecipeSearchRepository['search']>[number]

// Highest diet rank of the ingredients each diet accepts: 0 vegan, 1 vegetarian, 2 pescatarian.
const MAX_DIET_RANK: { [D in Diet]: number } = { PESCATARIAN: 2, VEGAN: 0, VEGETARIAN: 1 }

const sameListSchemaOf = (list: string[] | undefined, message: string) => {
  return list === undefined
    ? z.undefined().optional()
    : z.array(z.string()).refine((values) => {
        return values.join(',') === list.join(',')
      }, message)
}

// A cursor written for another text, other ingredients, other preferences or another sort is refused.
const positionSchemaOf = ({ diet, excludedAllergens, excludedIngredientIds, ingredientIds, q }: Criteria, sort: RecipeSort) => {
  const search = {
    id: z.uuid(),
    diet: diet === undefined ? z.undefined().optional() : z.literal(diet),
    excludedAllergens: sameListSchemaOf(excludedAllergens, 'Cursor of other allergens'),
    excludedIngredientIds: sameListSchemaOf(excludedIngredientIds, 'Cursor of other excluded ingredients'),
    ingredientIds: sameListSchemaOf(ingredientIds, 'Cursor of other ingredients'),
    q: q === undefined ? z.undefined().optional() : z.literal(q),
  }

  return z.discriminatedUnion('sort', [
    z.object({ ...search, sort: z.literal('DURATION'), totalDuration: durationSchema }),
    z.object({ ...search, averageRating: decimalSchema().nullable(), sort: z.literal('RATING') }),
    z.object({ ...search, matched: z.int(), missing: z.int(), score: z.number(), sort: z.literal('RELEVANCE'), title: z.string() }),
  ]).refine((position) => {
    return position.sort === sort
  }, 'Cursor of another sort')
}

const positionOf = (row: RecipeSearchRow, { diet, excludedAllergens, excludedIngredientIds, ingredientIds, q }: Criteria, sort: RecipeSort) => {
  const search = { id: row.id, diet, excludedAllergens, excludedIngredientIds, ingredientIds, q }

  return {
    DURATION: { ...search, sort, totalDuration: row.totalDuration.toString() },
    RATING: { ...search, averageRating: row.averageRating?.toString() ?? null, sort },
    RELEVANCE: { ...search, matched: row.matched, missing: row.missing, score: row.score, sort, title: row.title },
  }[sort]
}

@Injectable()
class RecipeSearchService {

  public constructor(
    private readonly recipeSearchRepository: RecipeSearchRepository,
    private readonly pageCursors: PageCursors,
  ) {
    // Dependencies are parameter properties.
  }

  public async search(principal: SessionPrincipal, { cursor, limit, sort, ...criteria }: RecipeSearchQuery): Promise<RecipeSearchPage> {
    const position = this.pageCursors.read(cursor, positionSchemaOf(criteria, sort))
    const { diet, excludedAllergens, excludedIngredientIds, ingredientIds, q } = criteria
    const searched = {
      userId: principal.userId,
      excludedAllergens,
      excludedIngredientIds,
      ingredientIds,
      maxDietRank: diet === undefined ? undefined : MAX_DIET_RANK[diet],
      text: q,
    }
    const [rows, total] = await Promise.all([
      this.recipeSearchRepository.search({ ...searched, sort }, { after: position, limit: limit + 1 }),
      this.recipeSearchRepository.count(searched),
    ])
    const { items, nextCursor } = this.pageCursors.page(rows, limit, (row) => {
      return positionOf(row, criteria, sort)
    })

    return {
      items: items.map((row) => {
        return { ...toRecipeSummary(row), missingIngredientCount: criteria.ingredientIds === undefined ? null : row.missing }
      }),
      nextCursor,
      total,
    }
  }

}

export { RecipeSearchService }
