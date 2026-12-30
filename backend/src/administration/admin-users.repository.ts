import { Injectable } from '@nestjs/common'
import { desc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, gt, lt } from 'drizzle-pg-dialect/comparison/comparison'
import { count } from 'drizzle-pg-dialect/count/count'
import { exists } from 'drizzle-pg-dialect/exists/exists'
import { isNotNull, isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { containsPattern, ilike } from 'drizzle-pg-dialect/like/like'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { max } from 'drizzle-pg-dialect/min-max/min-max'
import { now } from 'drizzle-pg-dialect/now/now'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { aggregateSubquery } from 'drizzle-pg-dialect/scalar-subquery/scalar-subquery'
import { unaccent } from 'drizzle-pg-dialect/unaccent/unaccent'

import { DrizzleService } from '../database/drizzle.service.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { userIdentityTable } from '../database/schema/user-identity-table.ts'
import { userSessionTable } from '../database/schema/user-session-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { queryBuilder } from '../recipes/recipe-summary-selection.ts'

import type { AdminUserQuery } from './admin-user-schema.ts'

const openSessionOfUser = and(eq(userSessionTable.userId, userTable.id), isNull(userSessionTable.revokedAt), gt(userSessionTable.expiresAt, now()))

const recipeCount = aggregateSubquery(
  queryBuilder.select({ value: count() }).from(recipeTable)
    .where(queryCondition(and(eq(recipeTable.createdByUserId, userTable.id), isNull(recipeTable.deletedAt))))
)
const accessTokenExpiresAt = aggregateSubquery(
  queryBuilder.select({ value: max(userSessionTable.accessTokenExpiresAt) }).from(userSessionTable)
    .where(queryCondition(openSessionOfUser))
)

// A deleted account leaves a user without identity either, but without session.
const kindConditions = {
  ACCOUNT: isNotNull(userIdentityTable.userId),
  GUEST: and(isNull(userIdentityTable.userId), exists(queryBuilder.select({ id: userSessionTable.id }).from(userSessionTable)
    .where(queryCondition(openSessionOfUser)))),
}

@Injectable()
class AdminUsersRepository {

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  public async count(kind: AdminUserQuery['kind']) {
    const [row] = await this.drizzleService.database
      .select({ value: count() })
      .from(userTable)
      .leftJoin(userIdentityTable, queryCondition(eq(userIdentityTable.userId, userTable.id)))
      .where(queryCondition(kindConditions[kind]))

    return row?.value ?? 0
  }

  public async exists(id: string) {
    const rows = await this.drizzleService.database.select({ id: userTable.id }).from(userTable)
      .where(queryCondition(eq(userTable.id, id)))

    return rows.length > 0
  }

  // The users whose name or address contains `text`, newest first, after `afterId`.
  public async search({ kind, text }: { kind: AdminUserQuery['kind']; text: string | undefined; }, page: { afterId: string | undefined; limit: number; }) {
    const pattern = text === undefined ? undefined : unaccent(containsPattern(text))

    return this.drizzleService.database
      .select({
        id: userTable.id,
        name: userIdentityTable.name,
        accessTokenExpiresAt,
        createdAt: userTable.createdAt,
        email: userIdentityTable.email,
        recipeCount,
      })
      .from(userTable)
      .leftJoin(userIdentityTable, queryCondition(eq(userIdentityTable.userId, userTable.id)))
      .where(queryCondition(and(
        kindConditions[kind],
        pattern === undefined ? undefined : or(ilike(unaccent(userIdentityTable.name), pattern), ilike(unaccent(userIdentityTable.email), pattern)),
        page.afterId === undefined ? undefined : lt(userTable.id, page.afterId),
      )))
      .orderBy(sortKeys(desc(userTable.id)))
      .limit(page.limit)
  }

}

export { AdminUsersRepository }
