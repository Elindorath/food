import { Injectable } from '@nestjs/common'
import { asc, desc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { exists } from 'drizzle-pg-dialect/exists/exists'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { ilike, startsWithPattern } from 'drizzle-pg-dialect/like/like'
import { and } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { regexMatchIgnoringCase, wordStartPattern } from 'drizzle-pg-dialect/regex-match/regex-match'
import { unaccent } from 'drizzle-pg-dialect/unaccent/unaccent'

import { DrizzleService } from '../database/drizzle.service.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'

import type { SQLWrapper } from 'drizzle-orm'

// A word of `column` starts with `text`, and whether `column` itself does; case and accents ignored on both sides.
const wordStartOf = (column: SQLWrapper, text: string) => {
  const unaccented = unaccent(column)

  return {
    isPrefix: ilike(unaccented, unaccent(startsWithPattern(text))),
    matches: regexMatchIgnoringCase(unaccented, unaccent(wordStartPattern(text))),
  }
}

@Injectable()
class SearchSuggestionsRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // Ingredients of at least one live recipe with a word of their name starting with `text`.
  public async findIngredients(text: string, limit: number) {
    const { id, name } = ingredientTable
    const { isPrefix, matches } = wordStartOf(name, text)
    const inLiveRecipe = this.drizzleService.database
      .select({ recipeId: recipeIngredientTable.recipeId })
      .from(recipeIngredientTable)
      .innerJoin(recipeTable, queryCondition(eq(recipeTable.id, recipeIngredientTable.recipeId)))
      .where(queryCondition(and(eq(recipeIngredientTable.ingredientId, id), isNull(recipeTable.deletedAt))))

    return this.drizzleService.database
      .select({ id, name })
      .from(ingredientTable)
      .where(queryCondition(and(matches, exists(inLiveRecipe))))
      .orderBy(sortKeys(desc(isPrefix), asc(name), asc(id)))
      .limit(limit)
  }

  // Live recipes with a word of their title starting with `text`.
  public async findRecipes(text: string, limit: number) {
    const { id, title } = recipeTable
    const { isPrefix, matches } = wordStartOf(title, text)

    return this.drizzleService.database
      .select({ id, title })
      .from(recipeTable)
      .where(queryCondition(and(matches, isNull(recipeTable.deletedAt))))
      .orderBy(sortKeys(desc(isPrefix), asc(title), asc(id)))
      .limit(limit)
  }

}

export { SearchSuggestionsRepository }
