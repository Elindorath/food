import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { it } from '../testing/database-test.ts'

import { DishTypesRepository } from './dish-types.repository.ts'

const STARTER = { code: 'STARTER', imageUrl: null, label: 'Starter', rank: 10 } as const
const MAIN = { code: 'MAIN', imageUrl: 'https://example.com/main.jpg', label: 'Main', rank: 20 } as const
const SIDE = { code: 'SIDE', imageUrl: null, label: 'Side', rank: 15 } as const

const insertDishTypes = async (drizzleService: DrizzleService) => {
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
