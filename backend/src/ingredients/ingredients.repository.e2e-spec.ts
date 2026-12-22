import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { Transactions } from '../database/transactions.ts'
import { it } from '../testing/database-test.ts'

import { IngredientsRepository } from './ingredients.repository.ts'

const UNIT_CODE = 'pinch'

const SEA_SALT = { id: '019b0f7e-0000-7000-8000-0000000e0001', name: 'Sea salt' }
const SESAME = { id: '019b0f7e-0000-7000-8000-0000000e0002', name: 'Sesame' }
// Contains `sé`, which the search matches with `se`.
// cspell:words Rosé
const ROSE_WINE = { id: '019b0f7e-0000-7000-8000-0000000e0003', name: 'Rosé wine' }
const PEPPER = { id: '019b0f7e-0000-7000-8000-0000000e0004', name: 'Pepper' }
const PURE_JUICE = { id: '019b0f7e-0000-7000-8000-0000000e0005', name: '100% pure juice' }
const DRESSING = { id: '019b0f7e-0000-7000-8000-0000000e0006', name: '1000 Island dressing' }

const found = (ingredient: { id: string; name: string; }, isPrefix: boolean) => {
  return { ...ingredient, defaultAisleCode: 'spices', defaultUnitCode: UNIT_CODE, isPrefix }
}

const insertIngredients = async (drizzleService: DrizzleService) => {
  const zero = new Decimal('0')

  await drizzleService.database.insert(unitTable).values(insertValues(unitTable, [{ abbreviation: '', code: UNIT_CODE, dimension: 'COUNT' as const, label: 'pinch' }]))
  await drizzleService.database.insert(aisleKindTable).values(insertValues(aisleKindTable, [{ code: 'spices', label: 'Spices', rank: 20 }]))
  await drizzleService.database.insert(ingredientTable).values(insertValues(ingredientTable, [SEA_SALT, SESAME, ROSE_WINE, PEPPER, PURE_JUICE, DRESSING].map((ingredient) => {
    return { ...ingredient, carbs: zero, defaultAisleCode: 'spices', defaultUnitCode: UNIT_CODE, dietRank: 0, fat: zero, fiber: zero, kcal: zero, protein: zero }
  })))
}

describe('IngredientsRepository.search', () => {
  it('should read the ingredients whose name contains the text, case and accents ignored, those starting with it first, then by name', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new IngredientsRepository(drizzleService, new Transactions(drizzleService))

    await insertIngredients(drizzleService)

    await expect(repository.search({ ids: undefined, text: 'SE' }, { after: undefined, limit: 21 }))
      .resolves.toStrictEqual([found(SEA_SALT, true), found(SESAME, true), found(ROSE_WINE, false)])
  })

  it('should match the wildcards of the text as themselves', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new IngredientsRepository(drizzleService, new Transactions(drizzleService))

    await insertIngredients(drizzleService)

    await expect(repository.search({ ids: undefined, text: '100%' }, { after: undefined, limit: 21 }))
      .resolves.toStrictEqual([found(PURE_JUICE, true)])
  })

  it('should start after the position of the previous page', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new IngredientsRepository(drizzleService, new Transactions(drizzleService))

    await insertIngredients(drizzleService)

    await expect(repository.search({ ids: undefined, text: 'se' }, { after: { ...SEA_SALT, isPrefix: true }, limit: 21 }))
      .resolves.toStrictEqual([found(SESAME, true), found(ROSE_WINE, false)])
  })

  it('should keep only the listed ingredients', async ({ drizzleService }) => {
    expect.assertions(1)

    const repository = new IngredientsRepository(drizzleService, new Transactions(drizzleService))

    await insertIngredients(drizzleService)

    await expect(repository.search({ ids: [PEPPER.id, SEA_SALT.id], text: '' }, { after: undefined, limit: 21 }))
      .resolves.toStrictEqual([found(PEPPER, true), found(SEA_SALT, true)])
  })
})
