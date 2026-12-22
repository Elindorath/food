import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { it } from '../testing/database-test.ts'
import { createPageCursors } from '../testing/page-cursors.ts'

import { IngredientsRepository } from './ingredients.repository.ts'
import { IngredientsService } from './ingredients.service.ts'

import type { CreateIngredient } from './ingredient-schema.ts'

// cspell:words purée

const USER_A = '019b0f7e-0000-7000-8000-0000000c0051'
const PRINCIPAL_A = { sessionId: 'session', userId: USER_A }

const TOMATO_PUREE = '019b0f7e-0000-7000-8000-0000000f0051'
const TOMATO_SAUCE = '019b0f7e-0000-7000-8000-0000000f0052'

const RETIRED_AT = Temporal.Instant.from('2026-12-01T10:00:00Z')

// Codes and ranks differ from those of the other e2e files, whose transactions run at the same time.
const createService = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)
  const { database } = drizzleService

  await database.insert(unitTable).values(insertValues(unitTable, [
    { abbreviation: 'g', code: 'new-g', dimension: 'MASS' as const, label: 'gram', toBase: new Decimal(1) },
    { abbreviation: 'kg', code: 'new-kg', dimension: 'MASS' as const, label: 'kilogram', toBase: new Decimal(1_000) },
    { abbreviation: 'lb', code: 'new-lb', dimension: 'MASS' as const, label: 'pound', retiredAt: RETIRED_AT, toBase: new Decimal(454) },
    { abbreviation: 'ml', code: 'new-ml', dimension: 'VOLUME' as const, label: 'milliliter', toBase: new Decimal(1) },
    { abbreviation: '', code: 'new-piece', dimension: 'COUNT' as const, label: 'piece' },
  ]))
  await database.insert(aisleKindTable).values(insertValues(aisleKindTable, [{ code: 'new-produce', label: 'Produce', rank: 910 }]))
  await database.insert(userTable).values(insertValues(userTable, [{ id: USER_A }]))

  return new IngredientsService(new IngredientsRepository(drizzleService, transactions), createPageCursors().pageCursors, transactions)
}

const tomatoPuree: CreateIngredient = { id: TOMATO_PUREE, name: 'Tomato purée', defaultAisleCode: 'new-produce', defaultUnitCode: 'new-piece', measures: ['MASS', 'COUNT'] }

describe('IngredientsService.create', () => {
  it('should create the ingredient with the units of its measures that are not retired, and list it with them', async ({ drizzleService }) => {
    expect.assertions(2)

    const service = await createService(drizzleService)
    const ingredient = { id: TOMATO_PUREE, name: 'Tomato purée', defaultAisleCode: 'new-produce', defaultUnitCode: 'new-piece', unitCodes: ['new-g', 'new-kg', 'new-piece'] }

    await expect(service.create(PRINCIPAL_A, tomatoPuree)).resolves.toStrictEqual({ created: true, ingredient })
    await expect(service.search({ ids: [TOMATO_PUREE], limit: 20 })).resolves.toStrictEqual({ items: [ingredient], nextCursor: null })
  })

  it.for([
    { id: TOMATO_PUREE, name: 'Tomato sauce', case: 'the same id again' },
    { id: TOMATO_SAUCE, name: 'TOMATO PUREE', case: 'its name in another case and without accents' },
  ])('should return, not created, the ingredient for $case', async ({ id, name }, { drizzleService }) => {
    expect.assertions(1)

    const service = await createService(drizzleService)

    await service.create(PRINCIPAL_A, tomatoPuree)

    await expect(service.create(PRINCIPAL_A, { ...tomatoPuree, id, name, defaultUnitCode: 'new-ml', measures: ['VOLUME'] })).resolves.toStrictEqual({
      created: false,
      ingredient: { id: TOMATO_PUREE, name: 'Tomato purée', defaultAisleCode: 'new-produce', defaultUnitCode: 'new-piece', unitCodes: ['new-g', 'new-kg', 'new-piece'] },
    })
  })

  it('should refuse a retired default unit', async ({ drizzleService }) => {
    expect.assertions(1)

    const service = await createService(drizzleService)

    await expect(service.create(PRINCIPAL_A, { ...tomatoPuree, defaultUnitCode: 'new-lb' })).rejects.toMatchObject({
      members: { errors: [{ detail: 'Not a unit of the measures', pointer: '/defaultUnitCode' }] },
    })
  })
})
