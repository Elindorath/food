import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { recipeRatingTable } from '../database/schema/recipe-rating-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { it } from '../testing/database-test.ts'

import { RecipeSearchRepository } from './recipe-search.repository.ts'

import type { RecipeSearchPosition, RecipeSort } from './recipe-search.repository.ts'

// cspell:words carbonara carbonarra Blanquette blanquete brûlée crème Mijotée veau végétarienne
const USER = '019b0f7e-0000-7000-8000-0000000a0001'
const RATED_AT = Temporal.Instant.from('2026-12-01T20:00:00Z')
const PRINCIPAL = { sessionId: 'session', userId: USER }

const CARBONARA = { id: '019b0f7e-0000-7000-8000-0000000b0001', title: 'Spaghetti carbonara' }
const CREME_BRULEE = { id: '019b0f7e-0000-7000-8000-0000000b0002', title: 'Crème brûlée' }
const BLANQUETTE = { id: '019b0f7e-0000-7000-8000-0000000b0003', title: 'Blanquette de veau' }
const CARBONARA_SALAD = { id: '019b0f7e-0000-7000-8000-0000000b0004', title: 'Salade carbonara' }
const DELETED = { id: '019b0f7e-0000-7000-8000-0000000b0005', title: 'Carbonara végétarienne' }

const firstPage = { after: undefined, limit: 21 }

const idsOf = (rows: Array<{ id: string; }>) => {
  return rows.map(({ id }) => {
    return id
  })
}

/*
 * Total durations: carbonara 25 min, crème brûlée 60 min, blanquette 150 min, salad 25 min.
 * Average ratings: crème brûlée 5, carbonara 3; the others have none.
 */
const insertRecipes = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)

  await transactions.write(PRINCIPAL, async () => {
    const { current } = transactions
    const recipe = { createdByUserId: USER, difficulty: 2, dishTypeCode: 'PASTA' }

    await current.insert(userTable).values(insertValues(userTable, [{ id: USER }]))
    // Code and rank differ from those of the other e2e files, whose transactions run at the same time.
    await current.insert(dishTypeTable).values(insertValues(dishTypeTable, [{ code: 'PASTA', label: 'Pasta', rank: 220 }]))
    await current.insert(recipeTable).values(insertValues(recipeTable, [
      { ...recipe, ...CARBONARA, cookDuration: minutes(10), prepDuration: minutes(15) },
      { ...recipe, ...CREME_BRULEE, cookDuration: minutes(40), prepDuration: minutes(20) },
      { ...recipe, ...BLANQUETTE, cookDuration: minutes(120), description: 'Mijotée à la crème', prepDuration: minutes(30) },
      { ...recipe, ...CARBONARA_SALAD, cookDuration: minutes(5), prepDuration: minutes(20) },
      { ...recipe, ...DELETED, deletedAt: Temporal.Instant.from('2026-12-01T00:00:00Z') },
    ]))
    await current.insert(recipeRatingTable).values(insertValues(recipeRatingTable, [
      { recipeId: CARBONARA.id, userId: USER, changedAt: RATED_AT, value: 3 },
      { recipeId: CREME_BRULEE.id, userId: USER, changedAt: RATED_AT, value: 5 },
    ]))
  })

  return new RecipeSearchRepository(drizzleService)
}

const minutes = (count: number) => {
  return Temporal.Duration.from({ minutes: count })
}

// Ids of the recipes that contain `e`, read one recipe per page from `after`.
const readOneByOne = async (repository: RecipeSearchRepository, sort: RecipeSort, after: RecipeSearchPosition | undefined): Promise<string[]> => {
  const [row] = await repository.search({ sort, text: 'e' }, { after, limit: 1 })

  return row === undefined ? [] : [row.id, ...(await readOneByOne(repository, sort, { ...row, sort }))]
}

describe(RecipeSearchRepository, () => {
  describe('search', () => {
    it.for([
      { name: 'a misspelt word', found: [BLANQUETTE.id], text: 'blanquete' },
      { name: 'a misspelt word of two titles, equally close, by title', found: [CARBONARA_SALAD.id, CARBONARA.id], text: 'carbonarra' },
      { name: 'a word without its accents, in the title then the description', found: [CREME_BRULEE.id, BLANQUETTE.id], text: 'creme' },
      { name: 'words in another order', found: [CARBONARA.id], text: 'carbonara spaghetti' },
      { name: 'the start of a word', found: [CARBONARA_SALAD.id, CARBONARA.id], text: 'CARBO' },
    ])('should find $name, the live recipes closest first', async ({ found, text }, { drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)

      const rows = await repository.search({ sort: 'RELEVANCE', text }, firstPage)

      expect(idsOf(rows)).toStrictEqual(found)
    })

    it('should leave out the titles that only share a few letters with the text', async ({ drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)

      await expect(repository.search({ sort: 'RELEVANCE', text: 'crepes' }, firstPage)).resolves.toStrictEqual([])
    })

    it('should sort by total duration, then by id', async ({ drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)

      const rows = await repository.search({ sort: 'DURATION', text: 'e' }, firstPage)

      expect(idsOf(rows)).toStrictEqual([CARBONARA.id, CARBONARA_SALAD.id, CREME_BRULEE.id, BLANQUETTE.id])
    })

    it('should sort by decreasing average rating, unrated recipes last by id', async ({ drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)

      const rows = await repository.search({ sort: 'RATING', text: 'e' }, firstPage)

      expect(idsOf(rows)).toStrictEqual([CREME_BRULEE.id, CARBONARA.id, BLANQUETTE.id, CARBONARA_SALAD.id])
    })

    it.for(['DURATION', 'RATING', 'RELEVANCE'] as const)('should read every recipe once, page after page, sorted by %s', async (sort, { drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)
      const all = await repository.search({ sort, text: 'e' }, firstPage)
      const paged = await readOneByOne(repository, sort, undefined)

      expect(paged).toStrictEqual(idsOf(all))
    })
  })

  describe('count', () => {
    it('should count the live recipes the search reads', async ({ drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)

      await expect(repository.count('carbonarra')).resolves.toBe(2)
    })
  })
})
