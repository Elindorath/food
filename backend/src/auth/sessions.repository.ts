import { Injectable } from '@nestjs/common'
import { eq, gt, ne } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and } from 'drizzle-pg-dialect/logical/logical'
import { now } from 'drizzle-pg-dialect/now/now'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'

import { DrizzleService } from '../database/drizzle.service.ts'
import { userIdentityTable } from '../database/schema/user-identity-table.ts'
import { userSessionTable } from '../database/schema/user-session-table.ts'
import { Transactions } from '../database/transactions.ts'

type NewSession = Pick<typeof userSessionTable.$inferInsert, 'accessTokenExpiresAt' | 'accessTokenHash' | 'expiresAt' | 'refreshTokenHash' | 'userId'>

type RotatedTokens = Pick<
  typeof userSessionTable.$inferSelect,
  'accessTokenExpiresAt' | 'accessTokenHash' | 'expiresAt' | 'parentRefreshTokenHash' | 'refreshTokenHash'
>

const notRevoked = isNull(userSessionTable.revokedAt)

@Injectable()
class SessionsRepository {

  public constructor(private readonly drizzleService: DrizzleService, private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // The user of a session whose access token has not expired. Runs on every request, without a transaction.
  public async findActive(id: string) {
    const [row] = await this.drizzleService.database
      .select({ userId: userSessionTable.userId, accessTokenHash: userSessionTable.accessTokenHash })
      .from(userSessionTable)
      .where(queryCondition(and(eq(userSessionTable.id, id), notRevoked, gt(userSessionTable.accessTokenExpiresAt, now()))))

    return row
  }

  // A session neither revoked nor expired, locked: two refreshes sent together do not replace the same token.
  public async findForRefresh(id: string) {
    const [row] = await this.transactions.current
      .select({
        userId: userSessionTable.userId,
        createdAt: userSessionTable.createdAt,
        parentRefreshTokenHash: userSessionTable.parentRefreshTokenHash,
        refreshTokenHash: userSessionTable.refreshTokenHash,
      })
      .from(userSessionTable)
      .where(queryCondition(and(eq(userSessionTable.id, id), notRevoked, gt(userSessionTable.expiresAt, now()))))
      .for('update')

    return row
  }

  // Whether the user has an account; a guest has none.
  public async hasAccount(userId: string) {
    const rows = await this.transactions.current
      .select({ userId: userIdentityTable.userId })
      .from(userIdentityTable)
      .where(queryCondition(eq(userIdentityTable.userId, userId)))

    return rows.length > 0
  }

  public async insert(session: NewSession) {
    const [row] = await this.transactions.current
      .insert(userSessionTable)
      .values(insertValues(userSessionTable, session))
      .returning({ id: userSessionTable.id })

    if (row === undefined) {
      throw new Error('The session was not inserted')
    }

    return row.id
  }

  public async revoke(id: string) {
    await this.transactions.current
      .update(userSessionTable)
      .set(updateSet(userSessionTable, { revokedAt: now() }))
      .where(queryCondition(and(eq(userSessionTable.id, id), notRevoked)))
  }

  // Every session of the user, except `keptId` when it is given.
  public async revokeAll(userId: string, keptId: string | undefined) {
    await this.transactions.current
      .update(userSessionTable)
      .set(updateSet(userSessionTable, { revokedAt: now() }))
      .where(queryCondition(and(eq(userSessionTable.userId, userId), notRevoked, keptId === undefined ? undefined : ne(userSessionTable.id, keptId))))
  }

  public async rotate(id: string, tokens: RotatedTokens) {
    await this.transactions.current
      .update(userSessionTable)
      .set(updateSet(userSessionTable, tokens))
      .where(queryCondition(eq(userSessionTable.id, id)))
  }

}

export { SessionsRepository }
