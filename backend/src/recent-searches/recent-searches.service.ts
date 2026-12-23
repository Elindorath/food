import { Injectable } from '@nestjs/common'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { Transactions } from '../database/transactions.ts'

import { RecentSearchesRepository } from './recent-searches.repository.ts'

@Injectable()
class RecentSearchesService {

  public constructor(
    private readonly recentSearchesRepository: RecentSearchesRepository,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  // Returns the recent searches as they are now.
  public async add(principal: SessionPrincipal, query: string) {
    const queries = await this.transactions.write(principal, async () => {
      await this.recentSearchesRepository.addQuery(principal.userId, query)

      return this.recentSearchesRepository.findQueries(principal.userId)
    })

    return { queries }
  }

  public async list(principal: SessionPrincipal) {
    const queries = await this.transactions.read(async () => {
      return this.recentSearchesRepository.findQueries(principal.userId)
    })

    return { queries }
  }

  // Removing a text absent from the recent searches changes nothing.
  public async remove(principal: SessionPrincipal, query: string) {
    await this.transactions.write(principal, async () => {
      await this.recentSearchesRepository.removeQuery(principal.userId, query)
    })
  }

}

export { RecentSearchesService }
