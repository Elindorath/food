import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import { categoryTable } from '../database/schema/category-table.ts'
import { it } from '../testing/database-test.ts'

import { CategoriesRepository } from './categories.repository.ts'

const TART = { id: '019b0f7e-0000-7000-8000-0000000c000a', kind: 'DISH_TYPE', label: 'Tart' } as const
const DESSERT = { id: '019b0f7e-0000-7000-8000-0000000c000b', kind: 'DISH_TYPE', label: 'Dessert' } as const
const RETIRED = { id: '019b0f7e-0000-7000-8000-0000000c000c', kind: 'TAG', label: 'Former', retiredAt: Temporal.Instant.from('2026-12-01T00:00:00Z') } as const

describe('CategoriesRepository.findPage', () => {
  it('should read the categories not retired, by label then id', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new CategoriesRepository(drizzleService)

    await drizzleService.database.insert(categoryTable).values(insertValues(categoryTable, [TART, DESSERT, RETIRED]))

    await expect(repository.findPage({ after: undefined, limit: 21 })).resolves.toStrictEqual([DESSERT, TART])
  })

  it('should start after the label and id of the previous page', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new CategoriesRepository(drizzleService)

    await drizzleService.database.insert(categoryTable).values(insertValues(categoryTable, [TART, DESSERT]))

    await expect(repository.findPage({ after: DESSERT, limit: 21 })).resolves.toStrictEqual([TART])
  })
})
