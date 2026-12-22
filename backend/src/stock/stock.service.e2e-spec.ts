import { randomBytes } from 'node:crypto'

import { NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import { PageCursors } from '../common/api/page-cursors.ts'
import { instantOfUuidv7 } from '../common/zod/client-id-schema.ts'
import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { storageLocationKindTable } from '../database/schema/storage-location-kind-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'
import { it } from '../testing/database-test.ts'

import { StockRepository } from './stock.repository.ts'
import { StockService } from './stock.service.ts'

import type { CreateStockItem, StockItem } from './stock-item-schema.ts'

const USER_A = '019b0f7e-0000-7000-8000-0000000c0021'
const USER_B = '019b0f7e-0000-7000-8000-0000000c0022'
const PRINCIPAL_A = { sessionId: 'session', userId: USER_A }
const PRINCIPAL_B = { sessionId: 'session', userId: USER_B }

const BUTTER = '019b0f7e-0000-7000-8000-0000000f0021'
const RICE = '019b0f7e-0000-7000-8000-0000000f0022'
const APPLES = '019b0f7e-0000-7000-8000-0000000f0023'
const UNKNOWN = '019b0f7e-0000-7000-8000-0000000f0029'

// In the order of their creation, which the timestamps of their ids give.
const ITEM_1 = '019b0f7e-0001-7000-8000-0000000500a1'
const ITEM_2 = '019b0f7e-0002-7000-8000-0000000500a2'
const ITEM_3 = '019b0f7e-0003-7000-8000-0000000500a3'
const ITEM_4 = '019b0f7e-0004-7000-8000-0000000500a4'

const KEY_LENGTH = 32
const zero = new Decimal(0)

// Time of a change `offset` after the creation of ITEM_1, which its id holds.
const afterCreation = (offset: Temporal.DurationLike) => {
  return instantOfUuidv7(ITEM_1).add(offset)
}

const batch = (id: string | undefined, overrides: Partial<CreateStockItem> = {}): CreateStockItem => {
  return { id, ingredientId: BUTTER, bestBefore: null, locationCode: 'stock-fridge', quantity: new Decimal(250), unitCode: 'stock-g', ...overrides }
}

// Rice in the pantry, butter and apples in the fridge, a deleted batch, and a batch of B.
const fillStock = async (drizzleService: DrizzleService) => {
  const service = await insertCatalogue(drizzleService)

  for (const [principal, item] of [
    [PRINCIPAL_A, batch(ITEM_1, { ingredientId: RICE, locationCode: 'stock-pantry' })],
    [PRINCIPAL_A, batch(ITEM_2)],
    [PRINCIPAL_A, batch(ITEM_3, { ingredientId: APPLES, quantity: new Decimal(6), unitCode: 'stock-piece' })],
    [PRINCIPAL_A, batch(ITEM_4)],
    [PRINCIPAL_B, batch('019b0f7e-0005-7000-8000-0000000500a5')],
  ] as const) {
    // eslint-disable-next-line no-await-in-loop -- The batches are created one after the other.
    await service.create(principal, item)
  }

  await service.delete(PRINCIPAL_A, ITEM_4)

  return service
}

const idsOf = (items: StockItem[]) => {
  return items.map(({ id }) => {
    return id
  })
}

// Codes and ranks differ from those of the other e2e files, whose transactions run at the same time.
const insertCatalogue = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)
  const { database } = drizzleService

  await database.insert(unitTable).values(insertValues(unitTable, [
    { abbreviation: 'g', code: 'stock-g', dimension: 'MASS' as const, label: 'gram', toBase: new Decimal(1) },
    { abbreviation: 'pc', code: 'stock-piece', dimension: 'COUNT' as const, label: 'piece', toBase: null },
  ]))
  await database.insert(storageLocationKindTable).values(insertValues(storageLocationKindTable, [
    { code: 'stock-fridge', label: 'Fridge', rank: 510 },
    { code: 'stock-pantry', label: 'Pantry', rank: 520 },
    { code: 'stock-cellar', label: 'Cellar', rank: 530, retiredAt: Temporal.Instant.from('2026-12-01T00:00:00Z') },
  ]))
  await database.insert(aisleKindTable).values(insertValues(aisleKindTable, [{ code: 'stock-grocery', label: 'Grocery', rank: 520 }]))
  await database.insert(ingredientTable).values(insertValues(ingredientTable, [
    { id: BUTTER, name: 'Butter' },
    { id: RICE, name: 'Rice' },
    { id: APPLES, name: 'Apples' },
  ].map((ingredient) => {
    return { ...ingredient, carbs: zero, defaultAisleCode: 'stock-grocery', defaultUnitCode: 'stock-g', dietRank: 0, fat: zero, fiber: zero, kcal: zero, protein: zero }
  })))
  await transactions.write(PRINCIPAL_A, async () => {
    await transactions.current.insert(userTable).values(insertValues(userTable, [{ id: USER_A }, { id: USER_B }]))
  })

  const pageCursors = new PageCursors(new ConfigService({ api: { cursorKeys: [new Uint8Array(randomBytes(KEY_LENGTH))] } }))

  return new StockService(new StockRepository(transactions), transactions, pageCursors)
}

// Every page of the stock, `limit` batches at a time.
const listAll = async (service: StockService, limit: number, cursor?: string): Promise<string[]> => {
  const page = await service.list(PRINCIPAL_A, { cursor, limit })

  return page.nextCursor === null ? idsOf(page.items) : [...idsOf(page.items), ...(await listAll(service, limit, page.nextCursor))]
}

describe(StockService, () => {
  describe('create', () => {
    it('should add the batch and return it with its ingredient name', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertCatalogue(drizzleService)

      await expect(service.create(PRINCIPAL_A, batch(ITEM_1, { bestBefore: Temporal.PlainDate.from('2026-12-24') }))).resolves.toStrictEqual({
        created: true,
        item: { id: ITEM_1, ingredientId: BUTTER, name: 'Butter', bestBefore: '2026-12-24', locationCode: 'stock-fridge', quantity: 250, unitCode: 'stock-g' },
      })
    })

    it('should add a batch whose quantity is not known, with a generated id', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertCatalogue(drizzleService)
      const { created, item } = await service.create(PRINCIPAL_A, batch(undefined, { quantity: null, unitCode: null }))

      expect({ created, isUuidv7: item.id.charAt(14) === '7', quantity: item.quantity, unitCode: item.unitCode }).toStrictEqual({
        created: true,
        isUuidv7: true,
        quantity: null,
        unitCode: null,
      })
    })

    it('should return the batch as it is now when its creator sends its id again', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertCatalogue(drizzleService)

      await service.create(PRINCIPAL_A, batch(ITEM_1))
      await service.update(PRINCIPAL_A, ITEM_1, { changedAt: afterCreation({ seconds: 1 }), quantity: new Decimal(100), unitCode: 'stock-g' })

      await expect(service.create(PRINCIPAL_A, batch(ITEM_1, { ingredientId: RICE }))).resolves.toMatchObject({
        created: false,
        item: { id: ITEM_1, ingredientId: BUTTER, quantity: 100 },
      })
    })

    it('should refuse an id taken by another user', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertCatalogue(drizzleService)

      await service.create(PRINCIPAL_B, batch(ITEM_1))

      await expect(service.create(PRINCIPAL_A, batch(ITEM_1))).rejects.toStrictEqual(new ProblemException('id-conflict'))
    })

    it('should not bring back a batch removed since its creation', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertCatalogue(drizzleService)

      await service.create(PRINCIPAL_A, batch(ITEM_1))
      await service.delete(PRINCIPAL_A, ITEM_1)

      await expect(service.create(PRINCIPAL_A, batch(ITEM_1))).rejects.toBeInstanceOf(NotFoundException)
    })

    it('should refuse an unknown ingredient, a retired location and an unknown unit together', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertCatalogue(drizzleService)

      await expect(service.create(PRINCIPAL_A, batch(ITEM_1, { ingredientId: UNKNOWN, locationCode: 'stock-cellar', unitCode: 'stock-kg' }))).rejects.toStrictEqual(
        new ProblemException('validation-failed', {
          errors: [
            { detail: 'Unknown ingredient', pointer: '/ingredientId' },
            { detail: 'Unknown location', pointer: '/locationCode' },
            { detail: 'Unknown unit', pointer: '/unitCode' },
          ],
        }),
      )
    })
  })

  describe('update', () => {
    it('should date the count of the batch from the time its id holds', async ({ drizzleService }) => {
      expect.assertions(2)

      const service = await insertCatalogue(drizzleService)
      const count = { quantity: new Decimal(100), unitCode: 'stock-g' }

      await service.create(PRINCIPAL_A, batch(ITEM_1))

      await expect(service.update(PRINCIPAL_A, ITEM_1, { ...count, changedAt: afterCreation({ milliseconds: -1 }) })).resolves.toMatchObject({ quantity: 250 })
      await expect(service.update(PRINCIPAL_A, ITEM_1, { ...count, changedAt: afterCreation({ milliseconds: 1 }) })).resolves.toMatchObject({ quantity: 100 })
    })

    it('should decide the count, the location and the date apart', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertCatalogue(drizzleService)

      await service.create(PRINCIPAL_A, batch(ITEM_1, { bestBefore: Temporal.PlainDate.from('2026-12-24') }))
      await service.update(PRINCIPAL_A, ITEM_1, { changedAt: afterCreation({ minutes: 2 }), locationCode: 'stock-pantry' })

      await expect(service.update(PRINCIPAL_A, ITEM_1, {
        bestBefore: null,
        changedAt: afterCreation({ minutes: 1 }),
        locationCode: 'stock-fridge',
        quantity: null,
        unitCode: null,
      })).resolves.toMatchObject({ bestBefore: null, locationCode: 'stock-pantry', quantity: null, unitCode: null })
    })

    it('should refuse a retired location', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertCatalogue(drizzleService)

      await service.create(PRINCIPAL_A, batch(ITEM_1))

      await expect(service.update(PRINCIPAL_A, ITEM_1, { changedAt: afterCreation({ minutes: 1 }), locationCode: 'stock-cellar' })).rejects.toStrictEqual(
        new ProblemException('validation-failed', { errors: [{ detail: 'Unknown location', pointer: '/locationCode' }] }),
      )
    })

    it('should not find a removed batch', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertCatalogue(drizzleService)

      await service.create(PRINCIPAL_A, batch(ITEM_1))
      await service.delete(PRINCIPAL_A, ITEM_1)

      await expect(service.update(PRINCIPAL_A, ITEM_1, { changedAt: afterCreation({ minutes: 1 }), locationCode: 'stock-pantry' })).rejects.toBeInstanceOf(NotFoundException)
    })

    it('should not find a batch of another user', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertCatalogue(drizzleService)

      await service.create(PRINCIPAL_A, batch(ITEM_1))

      await expect(service.update(PRINCIPAL_B, ITEM_1, { changedAt: afterCreation({ minutes: 1 }), locationCode: 'stock-pantry' })).rejects.toBeInstanceOf(NotFoundException)
    })
  })

  describe('delete', () => {
    it('should remove the batch, and succeed when sent again', async ({ drizzleService }) => {
      expect.assertions(2)

      const service = await insertCatalogue(drizzleService)

      await service.create(PRINCIPAL_A, batch(ITEM_1))
      await service.delete(PRINCIPAL_A, ITEM_1)

      await expect(service.delete(PRINCIPAL_A, ITEM_1)).resolves.toBeUndefined()
      await expect(service.list(PRINCIPAL_A, { limit: 20 })).resolves.toStrictEqual({ items: [], nextCursor: null })
    })

    it('should not find a batch of another user', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertCatalogue(drizzleService)

      await service.create(PRINCIPAL_A, batch(ITEM_1))

      await expect(service.delete(PRINCIPAL_B, ITEM_1)).rejects.toBeInstanceOf(NotFoundException)
    })
  })

  describe('list', () => {
    it('should list the live batches of the caller by location, then ingredient name', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await fillStock(drizzleService)
      const { items } = await service.list(PRINCIPAL_A, { limit: 20 })

      expect(idsOf(items)).toStrictEqual([ITEM_3, ITEM_2, ITEM_1])
    })

    it('should give the same batches page by page', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await fillStock(drizzleService)

      await expect(listAll(service, 1)).resolves.toStrictEqual([ITEM_3, ITEM_2, ITEM_1])
    })
  })
})
