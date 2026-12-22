import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { storageLocationKindTable } from '../database/schema/storage-location-kind-table.ts'
import { it } from '../testing/database-test.ts'

import { StorageLocationKindsRepository } from './storage-location-kinds.repository.ts'

// Codes and ranks differ from those of the other e2e files, whose transactions run at the same time.
const PANTRY = { code: 'location-pantry', label: 'Pantry', rank: 110 } as const
const FRIDGE = { code: 'location-fridge', label: 'Fridge', rank: 120 } as const
const CELLAR = { code: 'location-cellar', label: 'Cellar', rank: 115 } as const

const insertStorageLocationKinds = async (drizzleService: DrizzleService) => {
  await drizzleService.database.insert(storageLocationKindTable).values(insertValues(storageLocationKindTable, [
    FRIDGE,
    PANTRY,
    { ...CELLAR, retiredAt: Temporal.Instant.from('2026-12-01T00:00:00Z') },
  ]))
}

describe('StorageLocationKindsRepository.findPage', () => {
  it('should read the storage location kinds not retired, by rank', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new StorageLocationKindsRepository(drizzleService)

    await insertStorageLocationKinds(drizzleService)

    await expect(repository.findPage({ afterRank: undefined, limit: 21 })).resolves.toStrictEqual([PANTRY, FRIDGE])
  })

  it('should start after the rank of the previous page', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new StorageLocationKindsRepository(drizzleService)

    await insertStorageLocationKinds(drizzleService)

    await expect(repository.findPage({ afterRank: 110, limit: 21 })).resolves.toStrictEqual([FRIDGE])
  })
})
