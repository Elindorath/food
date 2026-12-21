import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { it } from '../testing/database-test.ts'

import { UnitsRepository } from './units.repository.ts'

const GRAM = { abbreviation: 'g', code: 'g', dimension: 'MASS', label: 'gram' } as const
const KILOGRAM = { abbreviation: 'kg', code: 'kg', dimension: 'MASS', label: 'kilogram' } as const
const OUNCE = { abbreviation: 'oz', code: 'oz', dimension: 'MASS', label: 'ounce' } as const

const insertUnits = async (drizzleService: DrizzleService) => {
  await drizzleService.database.insert(unitTable).values(insertValues(unitTable, [
    { ...KILOGRAM, toBase: new Decimal('1000') },
    { ...GRAM, toBase: new Decimal('1') },
    { ...OUNCE, retiredAt: Temporal.Instant.from('2026-12-01T00:00:00Z'), toBase: new Decimal('28.35') },
  ]))
}

describe('UnitsRepository.findPage', () => {
  it('should read the units not retired, by code', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new UnitsRepository(drizzleService)

    await insertUnits(drizzleService)

    await expect(repository.findPage({ afterCode: undefined, limit: 21 })).resolves.toStrictEqual([GRAM, KILOGRAM])
  })

  it('should start after the code of the previous page', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new UnitsRepository(drizzleService)

    await insertUnits(drizzleService)

    await expect(repository.findPage({ afterCode: 'g', limit: 21 })).resolves.toStrictEqual([KILOGRAM])
  })
})
