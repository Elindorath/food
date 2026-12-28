import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { climateZoneTable } from '../database/schema/climate-zone-table.ts'
import { it } from '../testing/database-test.ts'

import { ClimateZonesRepository } from './climate-zones.repository.ts'

// Codes and labels differ from those of the other e2e files, whose transactions run at the same time.
const NORTH = { code: 'LIST_A', label: 'List north' }
const SOUTH = { code: 'LIST_B', label: 'List south' }
const RETIRED = { code: 'LIST_C', label: 'List retired', retiredAt: Temporal.Instant.from('2026-12-01T00:00:00Z') }

const insertZones = async (drizzleService: DrizzleService) => {
  await drizzleService.database.insert(climateZoneTable).values(insertValues(climateZoneTable, [SOUTH, NORTH, RETIRED]))
}

describe('ClimateZonesRepository.findPage', () => {
  it('should read the climate zones not retired, by code', async ({ drizzleService }) => {
    expect.assertions(2)

    const repository = new ClimateZonesRepository(drizzleService)

    await insertZones(drizzleService)

    await expect(repository.findPage({ afterCode: undefined, limit: 21 })).resolves.toStrictEqual([NORTH, SOUTH])
    await expect(repository.findPage({ afterCode: NORTH.code, limit: 21 })).resolves.toStrictEqual([SOUTH])
  })
})
