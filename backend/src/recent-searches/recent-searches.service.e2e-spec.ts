import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { RECENT_SEARCH_LIMIT } from '../database/schema/user-recent-search-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { it } from '../testing/database-test.ts'

import { RecentSearchesRepository } from './recent-searches.repository.ts'
import { RecentSearchesService } from './recent-searches.service.ts'

const USER_A = '019b0f7e-0000-7000-8000-0000000c0071'
const USER_B = '019b0f7e-0000-7000-8000-0000000c0072'
const PRINCIPAL_A = { sessionId: 'session', userId: USER_A }
const PRINCIPAL_B = { sessionId: 'session', userId: USER_B }

const insertUsers = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)

  await transactions.write(PRINCIPAL_A, async () => {
    await transactions.current.insert(userTable).values(insertValues(userTable, [{ id: USER_A }, { id: USER_B }]))
  })

  return new RecentSearchesService(new RecentSearchesRepository(transactions), transactions)
}

describe(RecentSearchesService, () => {
  it('should put each text first, without its earlier occurrence, for the caller only', async ({ drizzleService }) => {
    expect.assertions(4)

    const service = await insertUsers(drizzleService)

    await expect(service.list(PRINCIPAL_A)).resolves.toStrictEqual({ queries: [] })
    await expect(service.add(PRINCIPAL_A, 'pancakes')).resolves.toStrictEqual({ queries: ['pancakes'] })

    await service.add(PRINCIPAL_A, 'apple pie')

    await expect(service.add(PRINCIPAL_A, 'pancakes')).resolves.toStrictEqual({ queries: ['pancakes', 'apple pie'] })
    await expect(service.list(PRINCIPAL_B)).resolves.toStrictEqual({ queries: [] })
  })

  it('should keep the most recent texts up to the limit', async ({ drizzleService }) => {
    expect.assertions(1)

    const service = await insertUsers(drizzleService)
    const texts = Array.from({ length: RECENT_SEARCH_LIMIT + 2 }, (_, index) => {
      return `text ${index}`
    })

    for (const text of texts) {
      // eslint-disable-next-line no-await-in-loop -- Each text is added after the previous one.
      await service.add(PRINCIPAL_A, text)
    }

    await expect(service.list(PRINCIPAL_A)).resolves.toStrictEqual({ queries: texts.toReversed().slice(0, RECENT_SEARCH_LIMIT) })
  })

  it('should remove a text, and change nothing for a text absent', async ({ drizzleService }) => {
    expect.assertions(2)

    const service = await insertUsers(drizzleService)

    await service.remove(PRINCIPAL_A, 'pancakes')

    await expect(service.list(PRINCIPAL_A)).resolves.toStrictEqual({ queries: [] })

    await service.add(PRINCIPAL_A, 'pancakes')
    await service.add(PRINCIPAL_A, 'apple pie')
    await service.remove(PRINCIPAL_A, 'pancakes')
    await service.remove(PRINCIPAL_A, 'leek soup')

    await expect(service.list(PRINCIPAL_A)).resolves.toStrictEqual({ queries: ['apple pie'] })
  })
})
