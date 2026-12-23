import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { it } from '../testing/database-test.ts'

import { SearchSuggestionsRepository } from './search-suggestions.repository.ts'
import { SearchSuggestionsService } from './search-suggestions.service.ts'

// cspell:words farcies fantôme Gâteau gâte ntôme rôties Soupe Tarte tomate tomates Tomates Tomme verte
const USER = '019b0f7e-0000-7000-8000-0000000a0091'
const PRINCIPAL = { sessionId: 'session', userId: USER }

const STUFFED_TOMATOES = { id: '019b0f7e-0000-7000-8000-0000000b0091', title: 'Tomates farcies' }
const TOMATO_PIE = { id: '019b0f7e-0000-7000-8000-0000000b0092', title: 'Tarte à la tomate' }
const GHOST_CAKE = { id: '019b0f7e-0000-7000-8000-0000000b0093', title: 'Gâteau fantôme' }
const TOMATO_SOUP = { id: '019b0f7e-0000-7000-8000-0000000b0094', title: 'Soupe de tomates' }
const TOMATO_SALAD = { id: '019b0f7e-0000-7000-8000-0000000b0095', title: 'Salade de tomates' }
const DELETED = { id: '019b0f7e-0000-7000-8000-0000000b0096', title: 'Tomates rôties' }

const TOMATO = { id: '019b0f7e-0000-7000-8000-0000000c0091', name: 'Tomate' }
const CHERRY_TOMATO = { id: '019b0f7e-0000-7000-8000-0000000c0092', name: 'Tomates cerises' }
// In no recipe.
const TOMME = { id: '019b0f7e-0000-7000-8000-0000000c0093', name: 'Tomme' }
// Only in the deleted recipe.
const GREEN_TOMATO = { id: '019b0f7e-0000-7000-8000-0000000c0094', name: 'Tomate verte' }

const INGREDIENTS_OF = {
  [DELETED.id]: [GREEN_TOMATO.id],
  [STUFFED_TOMATOES.id]: [TOMATO.id],
  [TOMATO_PIE.id]: [CHERRY_TOMATO.id],
}

const insertRecipes = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)
  const { database } = drizzleService
  const zero = new Decimal(0)

  // Codes and ranks differ from those of the other e2e files, whose transactions run at the same time.
  await database.insert(unitTable).values(insertValues(unitTable, [{ abbreviation: 'g', code: 'suggestion-g', dimension: 'MASS' as const, label: 'gram', toBase: new Decimal(1) }]))
  await database.insert(aisleKindTable).values(insertValues(aisleKindTable, [{ code: 'suggestion-grocery', label: 'Grocery', rank: 340 }]))
  await database.insert(ingredientTable).values(insertValues(ingredientTable, [TOMATO, CHERRY_TOMATO, TOMME, GREEN_TOMATO].map((ingredient) => {
    return { ...ingredient, carbs: zero, defaultAisleCode: 'suggestion-grocery', defaultUnitCode: 'suggestion-g', fat: zero, fiber: zero, kcal: zero, protein: zero }
  })))
  await transactions.write(PRINCIPAL, async () => {
    const { current } = transactions
    const recipe = { createdByUserId: USER, difficulty: 2, dishTypeCode: 'SUGGESTION_MAIN' }

    await current.insert(userTable).values(insertValues(userTable, [{ id: USER }]))
    await current.insert(dishTypeTable).values(insertValues(dishTypeTable, [{ code: 'SUGGESTION_MAIN', label: 'Suggestion main', rank: 230 }]))
    await current.insert(recipeTable).values(insertValues(recipeTable, [
      { ...recipe, ...STUFFED_TOMATOES },
      { ...recipe, ...TOMATO_PIE },
      { ...recipe, ...GHOST_CAKE },
      { ...recipe, ...TOMATO_SOUP },
      { ...recipe, ...TOMATO_SALAD },
      { ...recipe, ...DELETED, deletedAt: Temporal.Instant.from('2026-12-01T00:00:00Z') },
    ]))
    await current.insert(recipeIngredientTable).values(insertValues(recipeIngredientTable, Object.entries(INGREDIENTS_OF).flatMap(([recipeId, ingredientIds]) => {
      return ingredientIds.map((ingredientId, index) => {
        return { ingredientId, recipeId, position: index + 1, quantity: new Decimal(100), unitCode: 'suggestion-g' }
      })
    })))
  })

  return new SearchSuggestionsService(new SearchSuggestionsRepository(drizzleService))
}

describe(SearchSuggestionsService, () => {
  it('should suggest the live recipes with a word starting with the text, those starting with it first, three at most', async ({ drizzleService }) => {
    expect.assertions(1)

    const service = await insertRecipes(drizzleService)

    const { recipes } = await service.suggest('TOM')

    expect(recipes).toStrictEqual([STUFFED_TOMATOES, TOMATO_SALAD, TOMATO_SOUP])
  })

  it('should ignore accents on both sides', async ({ drizzleService }) => {
    expect.assertions(1)

    const service = await insertRecipes(drizzleService)

    await expect(service.suggest('gâte')).resolves.toMatchObject({ recipes: [GHOST_CAKE] })
  })

  it('should leave out a text found inside a word', async ({ drizzleService }) => {
    expect.assertions(1)

    const service = await insertRecipes(drizzleService)

    await expect(service.suggest('ntôme')).resolves.toStrictEqual({ ingredients: [], recipes: [] })
  })

  it('should suggest the ingredients of at least one live recipe', async ({ drizzleService }) => {
    expect.assertions(1)

    const service = await insertRecipes(drizzleService)

    const { ingredients } = await service.suggest('tom')

    expect(ingredients).toStrictEqual([TOMATO, CHERRY_TOMATO])
  })

  it('should take the special characters of a regular expression as they are', async ({ drizzleService }) => {
    expect.assertions(1)

    const service = await insertRecipes(drizzleService)

    await expect(service.suggest('tom.*')).resolves.toStrictEqual({ ingredients: [], recipes: [] })
  })
})
