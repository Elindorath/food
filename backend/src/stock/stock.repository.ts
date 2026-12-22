import { Injectable } from '@nestjs/common'
import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { eq, gt, lt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { now } from 'drizzle-pg-dialect/now/now'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictDoNothing, insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'

import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { stockItemTable } from '../database/schema/stock-item-table.ts'
import { storageLocationKindTable } from '../database/schema/storage-location-kind-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { Transactions } from '../database/transactions.ts'

import { stockLeft, withStockLeft } from './stock-left.ts'

import type BigNumber from 'bignumber.js'
import type { SQL } from 'drizzle-orm'

type NewStockItem = typeof stockItemTable.$inferInsert

type StockPosition = { id: string; name: string; rank: number; }

const stockItemSelection = {
  id: stockItemTable.id,
  ingredientId: stockItemTable.ingredientId,
  name: ingredientTable.name,
  userId: stockItemTable.userId,
  bestBefore: stockItemTable.bestBefore,
  deletedAt: stockItemTable.deletedAt,
  locationCode: stockItemTable.locationCode,
  quantity: stockLeft,
  rank: storageLocationKindTable.rank,
  unitCode: stockItemTable.unitCode,
}

// Batches by location rank, ingredient name, then id.
const afterPosition = (after: StockPosition) => {
  const { id } = stockItemTable
  const { name } = ingredientTable
  const { rank } = storageLocationKindTable
  const afterName = or(gt(name, after.name), and(eq(name, after.name), gt(id, after.id)))

  return or(gt(rank, after.rank), and(eq(rank, after.rank), afterName))
}

@Injectable()
class StockRepository {

  public constructor(private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  private selectItems(condition: SQL | undefined) {
    return this.transactions.current
      .select(stockItemSelection)
      .from(stockItemTable)
      .innerJoin(ingredientTable, queryCondition(eq(ingredientTable.id, stockItemTable.ingredientId)))
      .innerJoin(storageLocationKindTable, queryCondition(eq(storageLocationKindTable.code, stockItemTable.locationCode)))
      .where(queryCondition(condition))
  }

  // A batch, deleted or not.
  public async findItem(id: string) {
    const [row] = await this.selectItems(eq(stockItemTable.id, id))

    return row
  }

  // Batches of the user not deleted and with something left, after `after`.
  public async findStock(userId: string, page: { after: StockPosition | undefined; limit: number; }) {
    const { after } = page

    return this.selectItems(and(
      eq(stockItemTable.userId, userId),
      isNull(stockItemTable.deletedAt),
      withStockLeft,
      after === undefined ? undefined : afterPosition(after),
    ))
      .orderBy(sortKeys(asc(storageLocationKindTable.rank), asc(ingredientTable.name), asc(stockItemTable.id)))
      .limit(page.limit)
  }

  // `undefined` when the id is already taken.
  public async insertIfAbsent(item: NewStockItem) {
    const [row] = await this.transactions.current
      .insert(stockItemTable)
      .values(insertValues(stockItemTable, item))
      .onConflictDoNothing(conflictDoNothing(stockItemTable, { target: stockItemTable.id }))
      .returning({ id: stockItemTable.id })

    return row?.id
  }

  public async isIngredient(ingredientId: string) {
    const [row] = await this.transactions.current
      .select({ id: ingredientTable.id })
      .from(ingredientTable)
      .where(queryCondition(eq(ingredientTable.id, ingredientId)))

    return row !== undefined
  }

  // A location kind not retired.
  public async isLocation(code: string) {
    const [row] = await this.transactions.current
      .select({ code: storageLocationKindTable.code })
      .from(storageLocationKindTable)
      .where(queryCondition(and(eq(storageLocationKindTable.code, code), isNull(storageLocationKindTable.retiredAt))))

    return row !== undefined
  }

  // A unit not retired.
  public async isUnit(code: string) {
    const [row] = await this.transactions.current
      .select({ code: unitTable.code })
      .from(unitTable)
      .where(queryCondition(and(eq(unitTable.code, code), isNull(unitTable.retiredAt))))

    return row !== undefined
  }

  // Marks the batch deleted; a deleted batch keeps the time of its first deletion.
  public async markDeleted(id: string) {
    await this.transactions.current
      .update(stockItemTable)
      .set(updateSet(stockItemTable, { deletedAt: now() }))
      .where(queryCondition(and(eq(stockItemTable.id, id), isNull(stockItemTable.deletedAt))))
  }

  // Applied only to a live batch whose best-before date changed before `changedAt`.
  public async setBestBefore(id: string, { bestBefore, changedAt }: { bestBefore: Temporal.PlainDate | null; changedAt: Temporal.Instant; }) {
    await this.transactions.current
      .update(stockItemTable)
      .set(updateSet(stockItemTable, { bestBefore, bestBeforeChangedAt: changedAt }))
      .where(queryCondition(and(eq(stockItemTable.id, id), isNull(stockItemTable.deletedAt), lt(stockItemTable.bestBeforeChangedAt, changedAt))))
  }

  // Applied only to a live batch whose location changed before `changedAt`.
  public async setLocation(id: string, { changedAt, locationCode }: { changedAt: Temporal.Instant; locationCode: string; }) {
    await this.transactions.current
      .update(stockItemTable)
      .set(updateSet(stockItemTable, { locationChangedAt: changedAt, locationCode }))
      .where(queryCondition(and(eq(stockItemTable.id, id), isNull(stockItemTable.deletedAt), lt(stockItemTable.locationChangedAt, changedAt))))
  }

  // A count, applied only to a live batch counted before `changedAt`.
  public async setQuantity(id: string, { changedAt, quantity, unitCode }: { changedAt: Temporal.Instant; quantity: BigNumber | null; unitCode: string | null; }) {
    await this.transactions.current
      .update(stockItemTable)
      .set(updateSet(stockItemTable, { quantity, quantityChangedAt: changedAt, unitCode }))
      .where(queryCondition(and(eq(stockItemTable.id, id), isNull(stockItemTable.deletedAt), lt(stockItemTable.quantityChangedAt, changedAt))))
  }

}

export { StockRepository }
export type { StockPosition }
