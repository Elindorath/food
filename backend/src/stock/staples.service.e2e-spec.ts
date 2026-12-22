import { randomBytes } from 'node:crypto'

import { NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import { PageCursors } from '../common/api/page-cursors.ts'
import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { userIngredientPreferenceTable } from '../database/schema/user-ingredient-preference-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { it } from '../testing/database-test.ts'

import { StaplesRepository } from './staples.repository.ts'
import { StaplesService } from './staples.service.ts'

const USER_A = '019b0f7e-0000-7000-8000-0000000c0031'
const USER_B = '019b0f7e-0000-7000-8000-0000000c0032'
const PRINCIPAL_A = { sessionId: 'session', userId: USER_A }
const PRINCIPAL_B = { sessionId: 'session', userId: USER_B }

const SALT = '019b0f7e-0000-7000-8000-0000000f0031'
const PEPPER = '019b0f7e-0000-7000-8000-0000000f0032'
const OIL = '019b0f7e-0000-7000-8000-0000000f0033'

const EARLIER = Temporal.Instant.from('2026-12-20T10:00:00Z')
const LATER = Temporal.Instant.from('2026-12-20T11:00:00Z')
const KEY_LENGTH = 32
const zero = new Decimal(0)

// Codes and ranks differ from those of the other e2e files, whose transactions run at the same time. A preference of A for oil, without staple change.
const insertIngredients = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)
  const { database } = drizzleService

  await database.insert(unitTable).values(insertValues(unitTable, [{ abbreviation: 'g', code: 'staple-g', dimension: 'MASS' as const, label: 'gram', toBase: new Decimal(1) }]))
  await database.insert(aisleKindTable).values(insertValues(aisleKindTable, [{ code: 'staple-spices', label: 'Spices', rank: 570 }]))
  await database.insert(ingredientTable).values(insertValues(ingredientTable, [
    { id: SALT, name: 'Salt' },
    { id: PEPPER, name: 'Pepper' },
    { id: OIL, name: 'Oil' },
  ].map((ingredient) => {
    return { ...ingredient, carbs: zero, defaultAisleCode: 'staple-spices', defaultUnitCode: 'staple-g', dietRank: 0, fat: zero, fiber: zero, kcal: zero, protein: zero }
  })))
  await transactions.write(PRINCIPAL_A, async () => {
    await transactions.current.insert(userTable).values(insertValues(userTable, [{ id: USER_A }, { id: USER_B }]))
    await transactions.current.insert(userIngredientPreferenceTable).values(insertValues(userIngredientPreferenceTable, [{ ingredientId: OIL, userId: USER_A, defaultUnitCode: 'staple-g' }]))
  })

  const pageCursors = new PageCursors(new ConfigService({ api: { cursorKeys: [new Uint8Array(randomBytes(KEY_LENGTH))] } }))

  return new StaplesService(new StaplesRepository(transactions), transactions, pageCursors)
}

const namesOf = async (service: StaplesService, principal = PRINCIPAL_A) => {
  const { items } = await service.list(principal, { limit: 20 })

  return items.map(({ name }) => {
    return name
  })
}

describe(StaplesService, () => {
  it('should list the staples of the caller by name, a preference already there included', async ({ drizzleService }) => {
    expect.assertions(2)

    const service = await insertIngredients(drizzleService)

    await service.setStaple(PRINCIPAL_A, SALT, { changedAt: EARLIER, staple: true })
    await service.setStaple(PRINCIPAL_A, OIL, { changedAt: EARLIER, staple: true })
    await service.setStaple(PRINCIPAL_B, PEPPER, { changedAt: EARLIER, staple: true })

    await expect(namesOf(service)).resolves.toStrictEqual(['Oil', 'Salt'])
    await expect(namesOf(service, PRINCIPAL_B)).resolves.toStrictEqual(['Pepper'])
  })

  it('should keep the most recent change', async ({ drizzleService }) => {
    expect.assertions(2)

    const service = await insertIngredients(drizzleService)

    await service.setStaple(PRINCIPAL_A, SALT, { changedAt: LATER, staple: true })
    await service.setStaple(PRINCIPAL_A, SALT, { changedAt: EARLIER, staple: false })

    await expect(namesOf(service)).resolves.toStrictEqual(['Salt'])

    await service.setStaple(PRINCIPAL_A, SALT, { changedAt: LATER.add({ seconds: 1 }), staple: false })

    await expect(namesOf(service)).resolves.toStrictEqual([])
  })

  it('should not find an ingredient outside the catalogue', async ({ drizzleService }) => {
    expect.assertions(1)

    const service = await insertIngredients(drizzleService)

    await expect(service.setStaple(PRINCIPAL_A, '019b0f7e-0000-7000-8000-0000000f0039', { changedAt: EARLIER, staple: true })).rejects.toBeInstanceOf(NotFoundException)
  })
})
