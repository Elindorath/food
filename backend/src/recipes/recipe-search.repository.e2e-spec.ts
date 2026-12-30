import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { allergenTable } from '../database/schema/allergen-table.ts'
import { climateZoneTable } from '../database/schema/climate-zone-table.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { ingredientAllergenTable } from '../database/schema/ingredient-allergen-table.ts'
import { ingredientSeasonTable } from '../database/schema/ingredient-season-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeRatingTable } from '../database/schema/recipe-rating-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { userIngredientPreferenceTable } from '../database/schema/user-ingredient-preference-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { seasonMonthsOf } from '../database/season-months.ts'
import { Transactions } from '../database/transactions.ts'
import { it } from '../testing/database-test.ts'

import { RecipeSearchRepository } from './recipe-search.repository.ts'

import type { RecipeSearchCriteria, RecipeSearchPosition, RecipeSort } from './recipe-search.repository.ts'

// cspell:words carbonara carbonarra Blanquette blanquete brûlée crème Mijotée veau végétarienne
const USER = '019b0f7e-0000-7000-8000-0000000a0001'
const RATED_AT = Temporal.Instant.from('2026-12-01T20:00:00Z')
const PRINCIPAL = { sessionId: 'session', userId: USER }

const CARBONARA = { id: '019b0f7e-0000-7000-8000-0000000b0001', title: 'Spaghetti carbonara' }
const CREME_BRULEE = { id: '019b0f7e-0000-7000-8000-0000000b0002', title: 'Crème brûlée' }
const BLANQUETTE = { id: '019b0f7e-0000-7000-8000-0000000b0003', title: 'Blanquette de veau' }
const CARBONARA_SALAD = { id: '019b0f7e-0000-7000-8000-0000000b0004', title: 'Salade carbonara' }
const DELETED = { id: '019b0f7e-0000-7000-8000-0000000b0005', title: 'Carbonara végétarienne' }

const BACON = '019b0f7e-0000-7000-8000-0000000c0001'
const EGG = '019b0f7e-0000-7000-8000-0000000c0002'
const ONION = '019b0f7e-0000-7000-8000-0000000c0003'
const SALT = '019b0f7e-0000-7000-8000-0000000c0004'
const TOMATO = '019b0f7e-0000-7000-8000-0000000c0005'

// Codes and labels differ from those of the other e2e files, whose transactions run at the same time.
const EGG_ALLERGEN = 'search-egg'
// One an ingredient may contain.
const SMOKE_ALLERGEN = 'search-smoke'

const EGG_ALLERGEN_ID = '019b0f7e-0000-7000-8000-0000000d0001'
const SMOKE_ALLERGEN_ID = '019b0f7e-0000-7000-8000-0000000d0002'

// Two zones with opposite seasons, and one without any season.
const NORTH = 'search-north'
const SOUTH = 'search-south'
const UNKNOWN_ZONE = 'search-unknown'

const SEARCH_DESSERT = 'SEARCH_DESSERT'

// Salt is a staple of the user.
const INGREDIENTS_OF = {
  [BLANQUETTE.id]: [ONION, BACON],
  [CARBONARA.id]: [BACON, EGG, SALT],
  [CARBONARA_SALAD.id]: [EGG, BACON, TOMATO],
  [CREME_BRULEE.id]: [EGG],
  [DELETED.id]: [EGG],
}

const firstPage = { after: undefined, limit: 21 }

type SortedCriteria = RecipeSearchCriteria & { sort: RecipeSort; }

const byIngredients = (...ingredientIds: string[]): RecipeSearchCriteria => {
  return { userId: USER, ingredientIds, text: undefined }
}

const bySeason = (months: number[], zoneCode: string, shouldKeepUnseasonal = false): RecipeSearchCriteria => {
  return { userId: USER, season: { months, shouldKeepUnseasonal, zoneCode } }
}

const byText = (text: string): RecipeSearchCriteria => {
  return { userId: USER, ingredientIds: undefined, text }
}

const idsOf = (rows: Array<{ id: string; }>) => {
  return rows.map(({ id }) => {
    return id
  })
}

/*
 * Total durations: carbonara 25 min, crème brûlée 60 min, blanquette 150 min, salad 25 min.
 * Average ratings: crème brûlée 5, carbonara 3; the others have none.
 * Difficulties: crème brûlée 4, blanquette 3, the others 2. The crème brûlée is a dessert, the others pasta.
 */
const insertRecipes = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)
  const { database } = drizzleService
  const zero = new Decimal(0)

  // Codes and ranks differ from those of the other e2e files, whose transactions run at the same time.
  await database.insert(unitTable).values(insertValues(unitTable, [{ abbreviation: 'g', code: 'search-g', dimension: 'MASS' as const, label: 'gram', toBase: new Decimal(1) }]))
  await database.insert(aisleKindTable).values(insertValues(aisleKindTable, [{ code: 'search-grocery', label: 'Grocery', rank: 330 }]))
  await database.insert(ingredientTable).values(insertValues(ingredientTable, [
    { id: BACON, name: 'Bacon', dietRank: 3 },
    { id: EGG, name: 'Egg', dietRank: 1 },
    { id: ONION, name: 'Onion', dietRank: 0 },
    { id: SALT, name: 'Salt', dietRank: 0 },
    // Of unknown diet.
    { id: TOMATO, name: 'Tomato', dietRank: null },
  ].map((ingredient) => {
    return { ...ingredient, carbs: zero, defaultAisleCode: 'search-grocery', defaultUnitCode: 'search-g', fat: zero, fiber: zero, kcal: zero, protein: zero }
  })))

  await database.insert(allergenTable).values(insertValues(allergenTable, [
    { id: EGG_ALLERGEN_ID, code: EGG_ALLERGEN, label: 'Search egg' },
    { id: SMOKE_ALLERGEN_ID, code: SMOKE_ALLERGEN, label: 'Search smoke' },
  ]))
  await database.insert(ingredientAllergenTable).values(insertValues(ingredientAllergenTable, [
    { allergenId: EGG_ALLERGEN_ID, ingredientId: EGG },
    { allergenId: SMOKE_ALLERGEN_ID, ingredientId: BACON, isCertain: false },
  ]))
  await database.insert(climateZoneTable).values(insertValues(climateZoneTable, [{ code: NORTH, label: 'Search north' }, { code: SOUTH, label: 'Search south' }]))
  await database.insert(ingredientSeasonTable).values(insertValues(ingredientSeasonTable, [
    { ingredientId: ONION, seasonMonths: seasonMonthsOf([11, 12, 1]), zoneCode: NORTH },
    { ingredientId: EGG, seasonMonths: seasonMonthsOf([4, 5, 6]), zoneCode: NORTH },
    { ingredientId: TOMATO, seasonMonths: seasonMonthsOf([6, 7, 8]), zoneCode: NORTH },
    { ingredientId: TOMATO, seasonMonths: seasonMonthsOf([12, 1, 2]), zoneCode: SOUTH },
  ]))
  await transactions.write(PRINCIPAL, async () => {
    const { current } = transactions
    const recipe = { createdByUserId: USER, difficulty: 2, dishTypeCode: 'PASTA' }

    await current.insert(userTable).values(insertValues(userTable, [{ id: USER }]))
    // Code and rank differ from those of the other e2e files, whose transactions run at the same time.
    await current.insert(dishTypeTable).values(insertValues(dishTypeTable, [
      { code: 'PASTA', label: 'Pasta', rank: 220 },
      { code: SEARCH_DESSERT, label: 'Search dessert', rank: 221 },
    ]))
    await current.insert(recipeTable).values(insertValues(recipeTable, [
      { ...recipe, ...CARBONARA, cookDuration: minutes(10), prepDuration: minutes(15) },
      { ...recipe, ...CREME_BRULEE, cookDuration: minutes(40), difficulty: 4, dishTypeCode: SEARCH_DESSERT, prepDuration: minutes(20) },
      { ...recipe, ...BLANQUETTE, cookDuration: minutes(120), description: 'Mijotée à la crème', difficulty: 3, prepDuration: minutes(30) },
      { ...recipe, ...CARBONARA_SALAD, cookDuration: minutes(5), prepDuration: minutes(20) },
      { ...recipe, ...DELETED, deletedAt: Temporal.Instant.from('2026-12-01T00:00:00Z') },
    ]))
    await current.insert(recipeRatingTable).values(insertValues(recipeRatingTable, [
      { recipeId: CARBONARA.id, userId: USER, changedAt: RATED_AT, value: 3 },
      { recipeId: CREME_BRULEE.id, userId: USER, changedAt: RATED_AT, value: 5 },
    ]))
    await current.insert(recipeIngredientTable).values(insertValues(recipeIngredientTable, Object.entries(INGREDIENTS_OF).flatMap(([recipeId, ingredientIds]) => {
      return ingredientIds.map((ingredientId, index) => {
        return { ingredientId, recipeId, position: index + 1, quantity: new Decimal(100), unitCode: 'search-g' }
      })
    })))
    await current.insert(userIngredientPreferenceTable).values(insertValues(userIngredientPreferenceTable, [
      { ingredientId: SALT, userId: USER, isStaple: true, stapleChangedAt: RATED_AT },
    ]))
  })

  return new RecipeSearchRepository(drizzleService)
}

const minutes = (count: number) => {
  return Temporal.Duration.from({ minutes: count })
}

// Ids of the recipes `criteria` finds, read one recipe per page from `after`.
const readOneByOne = async (repository: RecipeSearchRepository, criteria: SortedCriteria, after: RecipeSearchPosition | undefined): Promise<string[]> => {
  const [row] = await repository.search(criteria, { after, limit: 1 })

  return row === undefined ? [] : [row.id, ...(await readOneByOne(repository, criteria, { ...row, sort: criteria.sort }))]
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

      const rows = await repository.search({ ...byText(text), sort: 'RELEVANCE' }, firstPage)

      expect(idsOf(rows)).toStrictEqual(found)
    })

    it('should leave out the titles that only share a few letters with the text', async ({ drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)

      await expect(repository.search({ ...byText('crepes'), sort: 'RELEVANCE' }, firstPage)).resolves.toStrictEqual([])
    })

    it('should sort by total duration, then by id', async ({ drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)

      const rows = await repository.search({ ...byText('e'), sort: 'DURATION' }, firstPage)

      expect(idsOf(rows)).toStrictEqual([CARBONARA.id, CARBONARA_SALAD.id, CREME_BRULEE.id, BLANQUETTE.id])
    })

    it('should sort by decreasing average rating, unrated recipes last by id', async ({ drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)

      const rows = await repository.search({ ...byText('e'), sort: 'RATING' }, firstPage)

      expect(idsOf(rows)).toStrictEqual([CREME_BRULEE.id, CARBONARA.id, BLANQUETTE.id, CARBONARA_SALAD.id])
    })

    it('should find the live recipes with one of the ingredients, most of them first, then the fewest missing, staples aside', async ({ drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)

      const rows = await repository.search({ ...byIngredients(EGG, BACON), sort: 'RELEVANCE' }, firstPage)

      expect(rows.map(({ id, matched, missing }) => {
        return { id, matched, missing }
      })).toStrictEqual([
        { id: CARBONARA.id, matched: 2, missing: 0 },
        { id: CARBONARA_SALAD.id, matched: 2, missing: 1 },
        { id: CREME_BRULEE.id, matched: 1, missing: 0 },
        { id: BLANQUETTE.id, matched: 1, missing: 1 },
      ])
    })

    it('should find the recipes that match both the text and the ingredients', async ({ drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)

      const rows = await repository.search({ ...byIngredients(TOMATO), sort: 'RELEVANCE', text: 'carbonara' }, firstPage)

      expect(idsOf(rows)).toStrictEqual([CARBONARA_SALAD.id])
    })

    it.for([
      { name: 'a diet', criteria: { ...byText('e'), maxDietRank: 1 }, found: [CREME_BRULEE.id] },
      { name: 'a diet, leaving out the ingredients of unknown diet', criteria: { ...byText('e'), maxDietRank: 3 }, found: [CARBONARA.id, CREME_BRULEE.id, BLANQUETTE.id] },
      { name: 'an allergen', criteria: { ...byText('e'), excludedAllergens: [EGG_ALLERGEN] }, found: [BLANQUETTE.id] },
      { name: 'an allergen an ingredient may contain', criteria: { ...byText('e'), excludedAllergens: [SMOKE_ALLERGEN] }, found: [CREME_BRULEE.id] },
      { name: 'an ingredient', criteria: { ...byText('e'), excludedIngredientIds: [TOMATO] }, found: [CARBONARA.id, CREME_BRULEE.id, BLANQUETTE.id] },
      { name: 'nothing, without text nor ingredients', criteria: { userId: USER }, found: [CARBONARA.id, CARBONARA_SALAD.id, CREME_BRULEE.id, BLANQUETTE.id] },
      { name: 'a dish type', criteria: { userId: USER, dishTypeCodes: [SEARCH_DESSERT] }, found: [CREME_BRULEE.id] },
      { name: 'a maximal duration, reached included', criteria: { userId: USER, maxTotalDuration: minutes(60) }, found: [CARBONARA.id, CARBONARA_SALAD.id, CREME_BRULEE.id] },
      { name: 'a maximal difficulty, reached included', criteria: { userId: USER, maxDifficulty: 3 }, found: [CARBONARA.id, CARBONARA_SALAD.id, BLANQUETTE.id] },
      { name: 'a minimal rating, leaving out the unrated recipes', criteria: { userId: USER, minRating: 3 }, found: [CARBONARA.id, CREME_BRULEE.id] },
      { name: 'required ingredients, all of them', criteria: { userId: USER, requiredIngredientIds: [EGG, BACON] }, found: [CARBONARA.id, CARBONARA_SALAD.id] },
    ])('should leave out the recipes excluded by $name', async ({ criteria, found }, { drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)

      const rows = await repository.search({ ...criteria, sort: 'DURATION' }, firstPage)

      expect(idsOf(rows)).toStrictEqual(found)
    })

    it.for([
      { name: 'a text', criteria: byText('e') },
      { name: 'ingredients', criteria: byIngredients(EGG, BACON) },
      { name: 'a text and ingredients', criteria: { ...byIngredients(EGG), text: 'e' } },
      { name: 'a text and exclusions', criteria: { ...byText('e'), excludedIngredientIds: [TOMATO], maxDietRank: 3 } },
      { name: 'filters only', criteria: { userId: USER, maxDifficulty: 4, requiredIngredientIds: [EGG] } },
      { name: 'a season', criteria: bySeason([5, 12], NORTH, true) },
    ].flatMap((search) => {
      return (['DURATION', 'RATING', 'RELEVANCE'] as const).map((sort) => {
        return { ...search, sort }
      })
    }))('should read every recipe found by $name once, page after page, sorted by $sort', async ({ criteria, sort }, { drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)
      const all = await repository.search({ ...criteria, sort }, firstPage)

      await expect(readOneByOne(repository, { ...criteria, sort }, undefined)).resolves.toStrictEqual(idsOf(all))
    })
  })

  // In the north, the carbonara and the crème brûlée follow the eggs, the blanquette the onions, the salad the eggs and the tomatoes.
  describe('seasons', () => {
    it.for([
      { name: 'a month of a recipe with one seasonal ingredient', criteria: bySeason([12], NORTH), found: [BLANQUETTE.id] },
      { name: 'the month two seasonal ingredients share', criteria: bySeason([6], NORTH), found: [CARBONARA.id, CARBONARA_SALAD.id, CREME_BRULEE.id] },
      { name: 'a month of one of two seasonal ingredients only', criteria: bySeason([7], NORTH), found: [] },
      { name: 'months the two ingredients each have, but do not share', criteria: bySeason([5, 7], NORTH), found: [CARBONARA.id, CREME_BRULEE.id] },
      { name: 'one of several months', criteria: bySeason([1, 4], NORTH), found: [CARBONARA.id, CREME_BRULEE.id, BLANQUETTE.id] },
      { name: 'another zone, whose seasons differ', criteria: bySeason([12], SOUTH), found: [CARBONARA_SALAD.id] },
      { name: 'another zone, the recipes without a season there included', criteria: bySeason([12], SOUTH, true), found: [CARBONARA.id, CARBONARA_SALAD.id, CREME_BRULEE.id, BLANQUETTE.id] },
      { name: 'another zone out of season, the recipes without a season there only', criteria: bySeason([7], SOUTH, true), found: [CARBONARA.id, CREME_BRULEE.id, BLANQUETTE.id] },
      { name: 'a zone without seasons', criteria: bySeason([7], UNKNOWN_ZONE), found: [] },
    ])('should find the recipes of $name', async ({ criteria, found }, { drizzleService }) => {
      expect.assertions(2)

      const repository = await insertRecipes(drizzleService)

      const rows = await repository.search({ ...criteria, sort: 'DURATION' }, firstPage)

      expect(idsOf(rows)).toStrictEqual(found)
      await expect(repository.count(criteria)).resolves.toBe(found.length)
    })
  })

  describe('count', () => {
    it.for([
      { name: 'a text', count: 2, criteria: byText('carbonarra') },
      { name: 'ingredients', count: 3, criteria: byIngredients(EGG) },
      { name: 'ingredients and exclusions', count: 1, criteria: { ...byIngredients(BACON), excludedAllergens: [EGG_ALLERGEN] } },
      { name: 'filters only', count: 3, criteria: { userId: USER, dishTypeCodes: ['PASTA'] } },
    ])('should count the live recipes the search by $name reads', async ({ count, criteria }, { drizzleService }) => {
      expect.assertions(1)

      const repository = await insertRecipes(drizzleService)

      await expect(repository.count(criteria)).resolves.toBe(count)
    })
  })
})
