import { Injectable } from '@nestjs/common'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { capped } from '../common/capped-instant.ts'
import { formatInstant } from '../common/zod/instant-schema.ts'
import { DEFAULT_CLIMATE_ZONE_CODE } from '../database/default-climate-zone-code.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'

import { SearchPreferencesRepository } from './search-preferences.repository.ts'

import type { SearchPreferences, SearchPreferencesWrite } from './search-preferences-schema.ts'

const DEFAULTS: SearchPreferences = { changedAt: null, climateZoneCode: DEFAULT_CLIMATE_ZONE_CODE, seasonMatch: null }

@Injectable()
class SearchPreferencesService {

  public constructor(
    private readonly searchPreferencesRepository: SearchPreferencesRepository,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  private async read(userId: string): Promise<SearchPreferences> {
    const row = await this.searchPreferencesRepository.find(userId)

    return row === undefined ? DEFAULTS : { ...row, changedAt: row.changedAt === null ? null : formatInstant(row.changedAt) }
  }

  // The preferences of the caller, or the defaults while they never changed them.
  public async get({ userId }: SessionPrincipal) {
    return this.transactions.read(async () => {
      return this.read(userId)
    })
  }

  // Replaces the preferences, if more recent than the stored change; returns them as they are now.
  public async set(principal: SessionPrincipal, write: SearchPreferencesWrite) {
    return this.transactions.write(principal, async () => {
      if (!await this.searchPreferencesRepository.isUsableZone(write.climateZoneCode)) {
        throw new ProblemException('validation-failed', { errors: [{ detail: 'Unknown climate zone', pointer: '/climateZoneCode' }] })
      }

      await this.searchPreferencesRepository.save(principal.userId, { ...write, changedAt: capped(write.changedAt) })

      return this.read(principal.userId)
    })
  }

}

export { SearchPreferencesService }
