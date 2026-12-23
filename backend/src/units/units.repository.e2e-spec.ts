import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { it } from '../testing/database-test.ts'

import { UnitsRepository } from './units.repository.ts'

const GRAM = { abbreviation: 'g', code: 'g', dimension: 'MASS', label: 'gram', system: 'METRIC', toBase: new Decimal('1') } as const
const KILOGRAM = { abbreviation: 'kg', code: 'kg', dimension: 'MASS', label: 'kilogram', system: 'METRIC', toBase: new Decimal('1000') } as const
const OUNCE = { abbreviation: 'oz', code: 'oz', dimension: 'MASS', label: 'ounce', system: 'US', toBase: new Decimal('28.349523125') } as const
const PIECE = { abbreviation: '', code: 'piece', dimension: 'COUNT', label: 'piece', system: null, toBase: null } as const

const insertUnits = async (drizzleService: DrizzleService) => {
  await drizzleService.database.insert(unitTable).values(insertValues(unitTable, [
    KILOGRAM,
    GRAM,
    PIECE,
    { ...OUNCE, retiredAt: Temporal.Instant.from('2026-12-01T00:00:00Z') },
  ]))
}

describe('UnitsRepository.findPage', () => {
  it('should read the units not retired, by code', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new UnitsRepository(drizzleService)

    await insertUnits(drizzleService)

    await expect(repository.findPage({ afterCode: undefined, limit: 21 })).resolves.toStrictEqual([GRAM, KILOGRAM, PIECE])
  })

  it('should start after the code of the previous page', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new UnitsRepository(drizzleService)

    await insertUnits(drizzleService)

    await expect(repository.findPage({ afterCode: 'g', limit: 21 })).resolves.toStrictEqual([KILOGRAM, PIECE])
  })
})
