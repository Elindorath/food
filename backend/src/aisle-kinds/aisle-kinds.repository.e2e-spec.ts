import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { it } from '../testing/database-test.ts'

import { AisleKindsRepository } from './aisle-kinds.repository.ts'

// Codes and ranks differ from those of the other e2e files, whose transactions run at the same time.
const PRODUCE = { code: 'kind-produce', defaultStorageLocationCode: null, label: 'Produce', rank: 110 } as const
const DAIRY = { code: 'kind-dairy', defaultStorageLocationCode: null, label: 'Dairy', rank: 120 } as const
const DRINKS = { code: 'kind-drinks', defaultStorageLocationCode: null, label: 'Drinks', rank: 115 } as const

const insertAisleKinds = async (drizzleService: DrizzleService) => {
  await drizzleService.database.insert(aisleKindTable).values(insertValues(aisleKindTable, [
    DAIRY,
    PRODUCE,
    { ...DRINKS, retiredAt: Temporal.Instant.from('2026-12-01T00:00:00Z') },
  ]))
}

describe('AisleKindsRepository.findPage', () => {
  it('should read the aisle kinds not retired, by rank', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new AisleKindsRepository(drizzleService)

    await insertAisleKinds(drizzleService)

    await expect(repository.findPage({ afterRank: undefined, limit: 21 })).resolves.toStrictEqual([PRODUCE, DAIRY])
  })

  it('should start after the rank of the previous page', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new AisleKindsRepository(drizzleService)

    await insertAisleKinds(drizzleService)

    await expect(repository.findPage({ afterRank: 110, limit: 21 })).resolves.toStrictEqual([DAIRY])
  })
})
