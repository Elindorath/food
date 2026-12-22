import { Injectable, NotFoundException } from '@nestjs/common'
import * as z from 'zod'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { capped } from '../common/capped-instant.ts'
import { instantOfUuidv7 } from '../common/zod/client-id-schema.ts'
import type { paginationSchema } from '../common/zod/pagination-schema.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'

import { StockRepository } from './stock.repository.ts'

import type { AsyncReturnType } from 'type-fest'

import type { CreateStockItem, StockItem, StockItemPage, StockItemPatch } from './stock-item-schema.ts'

type References = { ingredientId?: string | undefined; locationCode?: string | undefined; unitCode?: string | null | undefined; }

type StockItemRow = NonNullable<AsyncReturnType<StockRepository['findItem']>>

const positionSchema = z.object({ id: z.uuid(), name: z.string(), rank: z.int() })

const toStockItem = (row: StockItemRow): StockItem => {
  return {
    id: row.id,
    ingredientId: row.ingredientId,
    name: row.name,
    bestBefore: row.bestBefore?.toString() ?? null,
    locationCode: row.locationCode,
    quantity: row.quantity?.toNumber() ?? null,
    unitCode: row.unitCode,
  }
}

@Injectable()
class StockService {

  public constructor(
    private readonly stockRepository: StockRepository,
    private readonly transactions: Transactions,
    private readonly pageCursors: PageCursors,
  ) {
    // Dependencies are parameter properties.
  }

  // Every unknown reference, refused together.
  private async checkReferences({ ingredientId, locationCode, unitCode }: References) {
    const [isIngredient, isLocation, isUnit] = await Promise.all([
      ingredientId === undefined || this.stockRepository.isIngredient(ingredientId),
      locationCode === undefined || this.stockRepository.isLocation(locationCode),
      unitCode === undefined || unitCode === null || this.stockRepository.isUnit(unitCode),
    ])
    const errors = [
      ...(isIngredient ? [] : [{ detail: 'Unknown ingredient', pointer: '/ingredientId' }]),
      ...(isLocation ? [] : [{ detail: 'Unknown location', pointer: '/locationCode' }]),
      ...(isUnit ? [] : [{ detail: 'Unknown unit', pointer: '/unitCode' }]),
    ]

    if (errors.length > 0) {
      throw new ProblemException('validation-failed', { errors })
    }
  }

  // A batch of another user, or deleted, is not found.
  private async findOwnLive(principal: SessionPrincipal, id: string) {
    const row = await this.stockRepository.findItem(id)

    if (row?.userId !== principal.userId || row.deletedAt !== null) {
      throw new NotFoundException()
    }

    return toStockItem(row)
  }

  // The batch as it is now, sent again by its creator; an id taken by another user is a conflict.
  private async replayOf(principal: SessionPrincipal, id: string | undefined) {
    const row = id === undefined ? undefined : await this.stockRepository.findItem(id)

    if (row?.userId !== principal.userId) {
      throw new ProblemException('id-conflict')
    }

    if (row.deletedAt !== null) {
      throw new NotFoundException()
    }

    return { created: false, item: toStockItem(row) }
  }

  /*
   * Adds a batch, or returns it as it is now when its creator sends its `id` again.
   * Its changes date from the creation time the `id` holds: a change made offline after it is not lost.
   */
  public async create(principal: SessionPrincipal, input: CreateStockItem) {
    return this.transactions.write(principal, async () => {
      if (input.id !== undefined && await this.stockRepository.findItem(input.id) !== undefined) {
        return this.replayOf(principal, input.id)
      }

      await this.checkReferences(input)

      const createdAt = capped(input.id === undefined ? Temporal.Now.instant() : instantOfUuidv7(input.id))
      const insertedId = await this.stockRepository.insertIfAbsent({
        id: input.id,
        ingredientId: input.ingredientId,
        userId: principal.userId,
        bestBefore: input.bestBefore,
        bestBeforeChangedAt: createdAt,
        locationChangedAt: createdAt,
        locationCode: input.locationCode,
        quantity: input.quantity,
        quantityChangedAt: createdAt,
        unitCode: input.unitCode,
      })

      // Only a proposed id is taken here: the same batch, sent at the same time, was created first.
      return insertedId === undefined
        ? this.replayOf(principal, input.id)
        : { created: true, item: await this.findOwnLive(principal, insertedId) }
    })
  }

  // Deleting again succeeds.
  public async delete(principal: SessionPrincipal, id: string) {
    await this.transactions.write(principal, async () => {
      const row = await this.stockRepository.findItem(id)

      if (row?.userId !== principal.userId) {
        throw new NotFoundException()
      }

      await this.stockRepository.markDeleted(id)
    })
  }

  public async list(principal: SessionPrincipal, { cursor, limit }: z.output<typeof paginationSchema>): Promise<StockItemPage> {
    const position = this.pageCursors.read(cursor, positionSchema)
    const rows = await this.transactions.read(async () => {
      return this.stockRepository.findStock(principal.userId, { after: position, limit: limit + 1 })
    })
    const { items, nextCursor } = this.pageCursors.page(rows, limit, ({ id, name, rank }) => {
      return { id, name, rank }
    })

    return {
      items: items.map((row) => {
        return toStockItem(row)
      }),
      nextCursor,
    }
  }

  // Each change applies if it is more recent than the stored one; the batch is returned as it is now either way.
  public async update(principal: SessionPrincipal, id: string, { bestBefore, changedAt, locationCode, quantity, unitCode }: StockItemPatch) {
    return this.transactions.write(principal, async () => {
      await this.findOwnLive(principal, id)
      await this.checkReferences({ locationCode, unitCode })

      const at = capped(changedAt)

      if (quantity !== undefined && unitCode !== undefined) {
        await this.stockRepository.setQuantity(id, { changedAt: at, quantity, unitCode })
      }

      if (locationCode !== undefined) {
        await this.stockRepository.setLocation(id, { changedAt: at, locationCode })
      }

      if (bestBefore !== undefined) {
        await this.stockRepository.setBestBefore(id, { bestBefore, changedAt: at })
      }

      return this.findOwnLive(principal, id)
    })
  }

}

export { StockService }
