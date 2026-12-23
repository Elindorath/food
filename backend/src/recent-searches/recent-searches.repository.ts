import { Injectable } from '@nestjs/common'
import { arrayPrepend, arrayRemove, arraySlice } from 'drizzle-pg-dialect/array-functions/array-functions'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictUpdate, insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'

import { RECENT_SEARCH_LIMIT, userRecentSearchTable } from '../database/schema/user-recent-search-table.ts'
import { Transactions } from '../database/transactions.ts'

@Injectable()
class RecentSearchesRepository {

  public constructor(private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // Puts `query` first, without its earlier occurrence, and keeps the most recent ones up to the limit.
  public async addQuery(userId: string, query: string) {
    await this.transactions.current
      .insert(userRecentSearchTable)
      .values(insertValues(userRecentSearchTable, { userId, queries: [query] }))
      .onConflictDoUpdate(conflictUpdate(userRecentSearchTable, {
        set: { queries: arraySlice(arrayPrepend(query, arrayRemove(userRecentSearchTable.queries, query)), 1, RECENT_SEARCH_LIMIT) },
        target: [userRecentSearchTable.userId],
      }))
  }

  // Most recent first, empty when the user has searched nothing.
  public async findQueries(userId: string) {
    const [row] = await this.transactions.current
      .select({ queries: userRecentSearchTable.queries })
      .from(userRecentSearchTable)
      .where(queryCondition(eq(userRecentSearchTable.userId, userId)))

    return row?.queries ?? []
  }

  public async removeQuery(userId: string, query: string) {
    await this.transactions.current
      .update(userRecentSearchTable)
      .set(updateSet(userRecentSearchTable, { queries: arrayRemove(userRecentSearchTable.queries, query) }))
      .where(queryCondition(eq(userRecentSearchTable.userId, userId)))
  }

}

export { RecentSearchesRepository }
