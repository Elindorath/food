import { Injectable } from '@nestjs/common'
import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, gt, lt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictUpdate, excluded, insertValues } from 'drizzle-pg-dialect/row-values/row-values'

import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { userIngredientPreferenceTable } from '../database/schema/user-ingredient-preference-table.ts'
import { Transactions } from '../database/transactions.ts'

type StaplePosition = { ingredientId: string; name: string; }

@Injectable()
class StaplesRepository {

  public constructor(private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // Staples of the user by ingredient name, then id, after `after`.
  public async findStaples(userId: string, page: { after: StaplePosition | undefined; limit: number; }) {
    const { after, limit } = page
    const { id, name } = ingredientTable

    return this.transactions.current
      .select({ ingredientId: id, name })
      .from(userIngredientPreferenceTable)
      .innerJoin(ingredientTable, queryCondition(eq(id, userIngredientPreferenceTable.ingredientId)))
      .where(queryCondition(and(
        eq(userIngredientPreferenceTable.userId, userId),
        eq(userIngredientPreferenceTable.isStaple, true),
        after === undefined ? undefined : or(gt(name, after.name), and(eq(name, after.name), gt(id, after.ingredientId))),
      )))
      .orderBy(sortKeys(asc(name), asc(id)))
      .limit(limit)
  }

  public async isIngredient(ingredientId: string) {
    const [row] = await this.transactions.current
      .select({ id: ingredientTable.id })
      .from(ingredientTable)
      .where(queryCondition(eq(ingredientTable.id, ingredientId)))

    return row !== undefined
  }

  // Applied only if more recent than the stored change, or if none was stored.
  public async setStaple(userId: string, ingredientId: string, { changedAt, staple }: { changedAt: Temporal.Instant; staple: boolean; }) {
    const proposed = excluded(userIngredientPreferenceTable)
    const { stapleChangedAt } = userIngredientPreferenceTable

    await this.transactions.current
      .insert(userIngredientPreferenceTable)
      .values(insertValues(userIngredientPreferenceTable, { ingredientId, userId, isStaple: staple, stapleChangedAt: changedAt }))
      .onConflictDoUpdate(conflictUpdate(userIngredientPreferenceTable, {
        set: { isStaple: proposed.isStaple, stapleChangedAt: proposed.stapleChangedAt },
        setWhere: or(isNull(stapleChangedAt), lt(stapleChangedAt, proposed.stapleChangedAt)),
        target: [userIngredientPreferenceTable.userId, userIngredientPreferenceTable.ingredientId],
      }))
  }

}

export { StaplesRepository }
export type { StaplePosition }
