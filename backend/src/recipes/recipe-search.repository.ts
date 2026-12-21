import { Injectable } from '@nestjs/common'
import { add } from 'drizzle-pg-dialect/arithmetic/arithmetic'
import { asc, desc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, gt, lt } from 'drizzle-pg-dialect/comparison/comparison'
import { count } from 'drizzle-pg-dialect/count/count'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { containsPattern, ilike } from 'drizzle-pg-dialect/like/like'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { unaccent } from 'drizzle-pg-dialect/unaccent/unaccent'
import { wordSimilar, wordSimilarity } from 'drizzle-pg-dialect/word-similarity/word-similarity'

import { DrizzleService } from '../database/drizzle.service.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'

import { averageRating, recipeSummarySelection } from './recipe-summary-selection.ts'

import type BigNumber from 'bignumber.js'
import type { SQL } from 'drizzle-orm'

type RecipeSearchPosition =
  | { averageRating: BigNumber | null; id: string; sort: 'RATING'; }
  | { id: string; score: number; sort: 'RELEVANCE'; title: string; }
  | { id: string; sort: 'DURATION'; totalDuration: Temporal.Duration; }

type RecipeSort = RecipeSearchPosition['sort']

const totalDuration = add(recipeTable.prepDuration, recipeTable.cookDuration)

// Accents are ignored on both sides; no index serves `unaccent(title)`, so the search reads the whole table.
const matchOf = (text: string) => {
  const unaccentedTitle = unaccent(recipeTable.title)
  const contained = unaccent(containsPattern(text))
  const score = wordSimilarity(unaccent(text), unaccentedTitle)
  const condition = and(
    isNull(recipeTable.deletedAt),
    or(
      wordSimilar(unaccent(text), unaccentedTitle),
      ilike(unaccentedTitle, contained),
      ilike(unaccent(recipeTable.description), contained),
    ),
  )

  return { condition, score }
}

@Injectable()
class RecipeSearchRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // Live recipes `search` reads.
  public async count(text: string) {
    const [row] = await this.drizzleService.database
      .select({ total: count() })
      .from(recipeTable)
      .where(queryCondition(matchOf(text).condition))

    return row?.total ?? 0
  }

  /*
   * Live recipes whose title resembles `text` or whose title or description contains it, case and accents ignored,
   * after `after`, which has the position of a row of the same `sort`:
   * - RELEVANCE: by decreasing word similarity of `text` in the title, then by title;
   * - DURATION: by increasing preparation and cooking duration;
   * - RATING: by decreasing average rating, unrated recipes last.
   * Ties are broken by id.
   */
  public async search({ sort, text }: { sort: RecipeSort; text: string; }, page: { after: RecipeSearchPosition | undefined; limit: number; }) {
    const { condition, score } = matchOf(text)
    const { id, title } = recipeTable
    const { after } = page
    const keys: { [Sort in RecipeSort]: [SQL, ...SQL[]] } = {
      DURATION: [asc(totalDuration), asc(id)],
      RATING: [desc(averageRating, { nulls: 'last' }), asc(id)],
      RELEVANCE: [desc(score), asc(title), asc(id)],
    }

    return this.drizzleService.database
      .select({ ...recipeSummarySelection, score, totalDuration })
      .from(recipeTable)
      .where(queryCondition(and(condition, after === undefined ? undefined : afterPosition(after, score))))
      .orderBy(sortKeys(...keys[sort]))
      .limit(page.limit)
  }

}

function afterPosition(after: RecipeSearchPosition, score: ReturnType<typeof matchOf>['score']) {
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
      const afterTitle = or(gt(recipeTable.title, after.title), and(eq(recipeTable.title, after.title), afterId))

      return or(lt(score, after.score), and(eq(score, after.score), afterTitle))
    }
  }
}

export { RecipeSearchRepository }
export type { RecipeSearchPosition, RecipeSort }
