import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { now } from 'drizzle-pg-dialect/now/now'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { allergenTable } from '../database/schema/allergen-table.ts'
import { ingredientAllergenTable } from '../database/schema/ingredient-allergen-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { ingredientUnitTable } from '../database/schema/ingredient-unit-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { it } from '../testing/database-test.ts'

import { importIngredients } from './import-ingredients.ts'

import type { ImportedIngredient } from './ingredient-file-schema.ts'

const LEEK: ImportedIngredient = {
  name: 'Leek, raw',
  sourceFoodId: 'one:1',
  aisle: 'produce',
  allergens: { GLUTEN: false, LACTOSE: null },
  carbs: 3.2,
  dietRank: 0,
  fat: 0,
  fiber: null,
  kcal: 30,
  kind: 'INGREDIENT',
  measures: ['MASS', 'COUNT'],
  nameFrom: 'one:1',
  protein: 1,
  unit: 'g',
}
const ONION: ImportedIngredient = { ...LEEK, name: 'Onion, raw', sourceFoodId: 'one:2', kcal: 40 }

const insertReferences = async ({ database }: DrizzleService) => {
  await database.insert(unitTable).values(insertValues(unitTable, [
    { abbreviation: 'g', code: 'g', dimension: 'MASS' as const, label: 'gram', toBase: new Decimal('1') },
    { abbreviation: 'ml', code: 'ml', dimension: 'VOLUME' as const, label: 'milliliter', toBase: new Decimal('1') },
    { abbreviation: '', code: 'piece', dimension: 'COUNT' as const, label: 'piece' },
  ]))
  await database.insert(aisleKindTable).values(insertValues(aisleKindTable, [{ code: 'produce', label: 'Produce', rank: 10 }]))
  await database.insert(allergenTable).values(insertValues(allergenTable, [{ code: 'GLUTEN', label: 'Gluten' }, { code: 'LACTOSE', label: 'Lactose' }]))
}

const readAllergens = async ({ database }: DrizzleService) => {
  return database.select({ name: ingredientTable.name, code: allergenTable.code, isCertain: ingredientAllergenTable.isCertain })
    .from(ingredientAllergenTable)
    .innerJoin(allergenTable, queryCondition(eq(allergenTable.id, ingredientAllergenTable.allergenId)))
    .innerJoin(ingredientTable, queryCondition(eq(ingredientTable.id, ingredientAllergenTable.ingredientId)))
    .orderBy(sortKeys(asc(ingredientTable.name), asc(allergenTable.code)))
}

const readIngredients = async ({ database }: DrizzleService) => {
  return database
    .select({ name: ingredientTable.name, sourceFoodId: ingredientTable.sourceFoodId, kcal: ingredientTable.kcal, version: ingredientTable.version })
    .from(ingredientTable)
    .orderBy(sortKeys(asc(ingredientTable.name)))
}

describe(importIngredients, () => {
  it('should create the ingredients with every unit of their measures, then change nothing the second time', async ({ drizzleService }) => {
    expect.assertions(4)

    await insertReferences(drizzleService)

    await expect(importIngredients(drizzleService.database, [LEEK, ONION]))
      .resolves.toStrictEqual({ createdCount: 2, keptCount: 0, skippedNames: [], unchangedCount: 0, updatedCount: 0 })
    await expect(importIngredients(drizzleService.database, [LEEK, ONION]))
      .resolves.toStrictEqual({ createdCount: 0, keptCount: 0, skippedNames: [], unchangedCount: 2, updatedCount: 0 })
    await expect(readIngredients(drizzleService)).resolves.toStrictEqual([
      { name: 'Leek, raw', sourceFoodId: 'one:1', kcal: new Decimal('30'), version: 1 },
      { name: 'Onion, raw', sourceFoodId: 'one:2', kcal: new Decimal('40'), version: 1 },
    ])

    const units = await drizzleService.database.select({ unitCode: ingredientUnitTable.unitCode }).from(ingredientUnitTable)
      .orderBy(sortKeys(asc(ingredientUnitTable.unitCode)))

    expect(units.map(({ unitCode }) => {
      return unitCode
    })).toStrictEqual(['g', 'g', 'piece', 'piece'])
  })

  it('should link the allergens, an unknown one as uncertain, and replace them the next time', async ({ drizzleService }) => {
    expect.assertions(2)

    await insertReferences(drizzleService)
    await importIngredients(drizzleService.database, [LEEK, { ...ONION, allergens: { GLUTEN: true, LACTOSE: false } }])

    await expect(readAllergens(drizzleService)).resolves.toStrictEqual([
      { name: 'Leek, raw', code: 'LACTOSE', isCertain: false },
      { name: 'Onion, raw', code: 'GLUTEN', isCertain: true },
    ])

    await importIngredients(drizzleService.database, [{ ...LEEK, allergens: { GLUTEN: false, LACTOSE: true } }, { ...ONION, allergens: { GLUTEN: false, LACTOSE: false } }])

    await expect(readAllergens(drizzleService)).resolves.toStrictEqual([{ name: 'Leek, raw', code: 'LACTOSE', isCertain: true }])
  })

  it('should update two ingredients that exchange their names', async ({ drizzleService }) => {
    expect.assertions(1)

    await insertReferences(drizzleService)
    await importIngredients(drizzleService.database, [LEEK, ONION])
    await importIngredients(drizzleService.database, [{ ...LEEK, name: ONION.name }, { ...ONION, name: LEEK.name }])

    await expect(readIngredients(drizzleService)).resolves.toStrictEqual([
      { name: 'Leek, raw', sourceFoodId: 'one:2', kcal: new Decimal('40'), version: 2 },
      { name: 'Onion, raw', sourceFoodId: 'one:1', kcal: new Decimal('30'), version: 2 },
    ])
  })

  it('should leave an ingredient of another origin that has the name', async ({ drizzleService }) => {
    expect.assertions(2)

    await insertReferences(drizzleService)
    await drizzleService.database.insert(ingredientTable)
      .values(insertValues(ingredientTable, { name: 'leek, raw', defaultAisleCode: 'produce', defaultUnitCode: 'g' }))

    await expect(importIngredients(drizzleService.database, [LEEK]))
      .resolves.toStrictEqual({ createdCount: 0, keptCount: 0, skippedNames: ['Leek, raw'], unchangedCount: 0, updatedCount: 0 })
    await expect(readIngredients(drizzleService)).resolves.toStrictEqual([{ name: 'leek, raw', sourceFoodId: null, kcal: null, version: 1 }])
  })

  it('should leave alone an ingredient an administrator corrected, its allergens included', async ({ drizzleService }) => {
    expect.assertions(3)

    await insertReferences(drizzleService)
    await importIngredients(drizzleService.database, [LEEK, ONION])
    await drizzleService.database.update(ingredientTable)
      .set(updateSet(ingredientTable, { name: 'Leek', curatedAt: now() }))
      .where(queryCondition(eq(ingredientTable.sourceFoodId, LEEK.sourceFoodId)))

    await expect(importIngredients(drizzleService.database, [{ ...LEEK, allergens: { GLUTEN: true, LACTOSE: true }, kcal: 99 }, { ...ONION, name: 'leek' }]))
      .resolves.toStrictEqual({ createdCount: 0, keptCount: 1, skippedNames: ['leek'], unchangedCount: 0, updatedCount: 0 })
    await expect(readIngredients(drizzleService)).resolves.toStrictEqual([
      { name: 'Leek', sourceFoodId: 'one:1', kcal: new Decimal('30'), version: 1 },
      { name: 'Onion, raw', sourceFoodId: 'one:2', kcal: new Decimal('40'), version: 1 },
    ])
    await expect(readAllergens(drizzleService)).resolves.toStrictEqual([
      { name: 'Leek', code: 'LACTOSE', isCertain: false },
      { name: 'Onion, raw', code: 'LACTOSE', isCertain: false },
    ])
  })

  it('should refuse an unknown aisle or allergen, and a default unit outside the measures', async ({ drizzleService }) => {
    expect.assertions(4)

    await insertReferences(drizzleService)

    await expect(importIngredients(drizzleService.database, [{ ...LEEK, aisle: 'garden' }])).rejects.toThrow('unknown aisle')
    await expect(importIngredients(drizzleService.database, [{ ...LEEK, allergens: { EGG: true } }])).rejects.toThrow('unknown allergen')
    await expect(importIngredients(drizzleService.database, [{ ...LEEK, unit: 'ml' }])).rejects.toThrow('not a unit of its measures')
    await expect(readIngredients(drizzleService)).resolves.toStrictEqual([])
  })
})
