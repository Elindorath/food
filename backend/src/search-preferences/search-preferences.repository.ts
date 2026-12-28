import { Injectable } from '@nestjs/common'
import { eq, lt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictUpdate, excluded, insertValues } from 'drizzle-pg-dialect/row-values/row-values'

import { climateZoneTable } from '../database/schema/climate-zone-table.ts'
import { userSettingsTable } from '../database/schema/user-settings-table.ts'
import { Transactions } from '../database/transactions.ts'

import type { SearchPreferencesWrite } from './search-preferences-schema.ts'

@Injectable()
class SearchPreferencesRepository {

  public constructor(private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // Undefined while the user has no settings.
  public async find(userId: string) {
    const [row] = await this.transactions.current
      .select({
        changedAt: userSettingsTable.searchPreferencesChangedAt,
        climateZoneCode: userSettingsTable.climateZoneCode,
        seasonMatch: userSettingsTable.seasonMatch,
      })
      .from(userSettingsTable)
      .where(queryCondition(eq(userSettingsTable.userId, userId)))

    return row
  }

  // Whether the climate zone exists and is not retired.
  public async isUsableZone(code: string) {
    const [row] = await this.transactions.current
      .select({ code: climateZoneTable.code })
      .from(climateZoneTable)
      .where(queryCondition(and(eq(climateZoneTable.code, code), isNull(climateZoneTable.retiredAt))))

    return row !== undefined
  }

  // Applied only if more recent than the stored change, or if none was stored.
  public async save(userId: string, { changedAt, climateZoneCode, seasonMatch }: SearchPreferencesWrite) {
    const proposed = excluded(userSettingsTable)
    const { searchPreferencesChangedAt } = userSettingsTable

    await this.transactions.current
      .insert(userSettingsTable)
      .values(insertValues(userSettingsTable, { userId, climateZoneCode, searchPreferencesChangedAt: changedAt, seasonMatch }))
      .onConflictDoUpdate(conflictUpdate(userSettingsTable, {
        set: {
          climateZoneCode: proposed.climateZoneCode,
          searchPreferencesChangedAt: proposed.searchPreferencesChangedAt,
          seasonMatch: proposed.seasonMatch,
        },
        setWhere: or(isNull(searchPreferencesChangedAt), lt(searchPreferencesChangedAt, proposed.searchPreferencesChangedAt)),
        target: userSettingsTable.userId,
      }))
  }

}

export { SearchPreferencesRepository }
