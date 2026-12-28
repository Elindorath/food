import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { climateZoneTable } from '../database/schema/climate-zone-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { it } from '../testing/database-test.ts'

import { SearchPreferencesRepository } from './search-preferences.repository.ts'
import { SearchPreferencesService } from './search-preferences.service.ts'

import type { SearchPreferencesWrite } from './search-preferences-schema.ts'

const USER_A = '019b0f7e-0000-7000-8000-0000000c0081'
const USER_B = '019b0f7e-0000-7000-8000-0000000c0082'
const PRINCIPAL_A = { sessionId: 'session', userId: USER_A }
const PRINCIPAL_B = { sessionId: 'session', userId: USER_B }

// Codes and labels differ from those of the other e2e files, whose transactions run at the same time.
const ZONE = 'PREF_A'
const RETIRED_ZONE = 'PREF_B'

const EARLIER = '2026-12-20T10:00:00.000Z'
const LATER = '2026-12-20T11:00:00.000Z'

const DEFAULTS = { changedAt: null, climateZoneCode: 'FR', seasonMatch: null }

const createService = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)

  await drizzleService.database.insert(climateZoneTable).values(insertValues(climateZoneTable, [
    { code: ZONE, label: 'Preferences zone' },
    { code: RETIRED_ZONE, label: 'Preferences retired', retiredAt: Temporal.Instant.from(EARLIER) },
  ]))
  await drizzleService.database.insert(userTable).values(insertValues(userTable, [{ id: USER_A }, { id: USER_B }]))

  return new SearchPreferencesService(new SearchPreferencesRepository(transactions), transactions)
}

const write = (changedAt: string, seasonMatch: SearchPreferencesWrite['seasonMatch'], climateZoneCode = ZONE): SearchPreferencesWrite => {
  return { changedAt: Temporal.Instant.from(changedAt), climateZoneCode, seasonMatch }
}

describe(SearchPreferencesService, () => {
  it('should give the defaults, then the preferences of the caller alone', async ({ drizzleService }) => {
    expect.assertions(4)

    const service = await createService(drizzleService)
    const saved = { changedAt: EARLIER, climateZoneCode: ZONE, seasonMatch: 'IN_SEASON' }

    await expect(service.get(PRINCIPAL_A)).resolves.toStrictEqual(DEFAULTS)
    await expect(service.set(PRINCIPAL_A, write(EARLIER, 'IN_SEASON'))).resolves.toStrictEqual(saved)
    await expect(service.get(PRINCIPAL_A)).resolves.toStrictEqual(saved)
    await expect(service.get(PRINCIPAL_B)).resolves.toStrictEqual(DEFAULTS)
  })

  it('should keep the most recent change', async ({ drizzleService }) => {
    expect.assertions(2)

    const service = await createService(drizzleService)
    const removed = { changedAt: LATER, climateZoneCode: ZONE, seasonMatch: null }

    await service.set(PRINCIPAL_A, write(EARLIER, 'IN_SEASON'))

    await expect(service.set(PRINCIPAL_A, write(LATER, null))).resolves.toStrictEqual(removed)
    await expect(service.set(PRINCIPAL_A, write(EARLIER, 'NOT_OUT_OF_SEASON'))).resolves.toStrictEqual(removed)
  })

  it.for(['PREF_UNKNOWN', RETIRED_ZONE])('should refuse the zone %s, unknown or retired', async (zone, { drizzleService }) => {
    expect.assertions(1)

    const service = await createService(drizzleService)

    await expect(service.set(PRINCIPAL_A, write(EARLIER, null, zone))).rejects.toMatchObject({ code: 'validation-failed' })
  })
})
