import { Injectable } from '@nestjs/common'
import { desc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, lt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { containsPattern, ilike } from 'drizzle-pg-dialect/like/like'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { unaccent } from 'drizzle-pg-dialect/unaccent/unaccent'

import { DrizzleService } from '../database/drizzle.service.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { userIdentityTable } from '../database/schema/user-identity-table.ts'
import { averageRating, ratingCount } from '../recipes/recipe-summary-selection.ts'

@Injectable()
class AdminRecipesRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // The recipes not deleted whose title or author contains `text`, newest first, after `afterId`.
  public async search({ authorId, text }: { authorId: string | undefined; text: string | undefined; }, page: { afterId: string | undefined; limit: number; }) {
    const pattern = text === undefined ? undefined : unaccent(containsPattern(text))
    const textMatch = pattern === undefined
      ? undefined
      : or(ilike(unaccent(recipeTable.title), pattern), ilike(unaccent(userIdentityTable.name), pattern), ilike(unaccent(userIdentityTable.email), pattern))

    return this.drizzleService.database
      .select({
        authorId: recipeTable.createdByUserId,
        authorName: userIdentityTable.name,
        id: recipeTable.id,
        authorEmail: userIdentityTable.email,
        averageRating,
        createdAt: recipeTable.createdAt,
        dishTypeCode: recipeTable.dishTypeCode,
        ratingCount,
        title: recipeTable.title,
      })
      .from(recipeTable)
      .leftJoin(userIdentityTable, queryCondition(eq(userIdentityTable.userId, recipeTable.createdByUserId)))
      .where(queryCondition(and(
        isNull(recipeTable.deletedAt),
        textMatch,
        authorId === undefined ? undefined : eq(recipeTable.createdByUserId, authorId),
        page.afterId === undefined ? undefined : lt(recipeTable.id, page.afterId),
      )))
      .orderBy(sortKeys(desc(recipeTable.id)))
      .limit(page.limit)
  }

}

export { AdminRecipesRepository }
