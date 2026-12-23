import { Buffer } from 'node:buffer'

import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { photoTable } from '../database/schema/photo-table.ts'
import { it } from '../testing/database-test.ts'

import { DishTypesRepository } from './dish-types.repository.ts'

const PHOTO_ID = '019b0f7e-0000-7000-8000-0000000d0061'
const STARTER = { photoId: null, code: 'STARTER', label: 'Starter', rank: 10 } as const
const MAIN = { photoId: PHOTO_ID, code: 'MAIN', label: 'Main', rank: 20 } as const
const SIDE = { photoId: null, code: 'SIDE', label: 'Side', rank: 15 } as const

const insertDishTypes = async (drizzleService: DrizzleService) => {
  await drizzleService.database.insert(photoTable).values(insertValues(photoTable, [{ id: PHOTO_ID, large: Buffer.from('large'), small: Buffer.from('small') }]))
  await drizzleService.database.insert(dishTypeTable).values(insertValues(dishTypeTable, [
    MAIN,
    STARTER,
    { ...SIDE, retiredAt: Temporal.Instant.from('2026-12-01T00:00:00Z') },
  ]))
}

describe('DishTypesRepository.findPage', () => {
  it('should read the dish types not retired, by rank', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new DishTypesRepository(drizzleService)

    await insertDishTypes(drizzleService)

    await expect(repository.findPage({ afterRank: undefined, limit: 21 })).resolves.toStrictEqual([STARTER, MAIN])
  })

  it('should start after the rank of the previous page', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new DishTypesRepository(drizzleService)

    await insertDishTypes(drizzleService)

    await expect(repository.findPage({ afterRank: 10, limit: 21 })).resolves.toStrictEqual([MAIN])
  })
})
