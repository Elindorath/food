import { add } from 'drizzle-pg-dialect/arithmetic/arithmetic'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { concat } from 'drizzle-pg-dialect/concat/concat'
import { eqAny } from 'drizzle-pg-dialect/eq-any/eq-any'
import { isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'

import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { ingredientUnitTable } from '../database/schema/ingredient-unit-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'

import { planImport } from './import-plan.ts'

import type { NodePgQueryResultHKT } from 'drizzle-orm/node-postgres'
import type { PgDatabase } from 'drizzle-orm/pg-core'

import type { ImportedValues, StoredIngredient } from './import-plan.ts'
import type { ImportedIngredient } from './ingredient-file-schema.ts'

type Database = Pick<PgDatabase<NodePgQueryResultHKT, { [name: string]: unknown; }>, 'insert' | 'select' | 'update'>

// PostgreSQL takes 65,535 parameters in a query.
const INGREDIENTS_BY_QUERY = 2_000
const UNITS_BY_QUERY = 10_000

type References = Awaited<ReturnType<typeof readReferences>>

// An unknown aisle, or a default unit that is not one of the units, stops the import before it writes.
const checkReferences = (ingredients: ImportedIngredient[], references: References) => {
  const aisleCodes = new Set(references.aisles.map(({ code }) => {
    return code
  }))

  for (const ingredient of ingredients) {
    if (!aisleCodes.has(ingredient.aisle)) {
      throw new Error(`${ingredient.sourceFoodId}: unknown aisle « ${ingredient.aisle} »`)
    }

    if (!unitCodesOf(ingredient, references).includes(ingredient.unit)) {
      throw new Error(`${ingredient.sourceFoodId}: « ${ingredient.unit} » is not a unit of its measures`)
    }
  }
}

/*
 * Creates the ingredients of a file, or brings up to date those of a previous import. It deletes nothing: a recipe may use
 * an ingredient that left the file. To call in a transaction.
 */
const importIngredients = async (database: Database, ingredients: ImportedIngredient[]) => {
  const references = await readReferences(database)

  checkReferences(ingredients, references)

  const { created, skipped, unchangedCount, updated } = planImport(await readStored(database), ingredients)

  await updateStored(database, updated)
  await insertCreated(database, created)
  await insertUnits(database, ingredients, references)

  return {
    createdCount: created.length,
    skippedNames: skipped.map(({ name }) => {
      return name
    }),
    unchangedCount,
    updatedCount: updated.length,
  }
}

const inChunks = async <Item>(items: Item[], size: number, work: (chunk: Item[]) => Promise<unknown>) => {
  for (let start = 0; start < items.length; start += size) {
    // eslint-disable-next-line no-await-in-loop -- One connection runs the statements of a transaction one by one.
    await work(items.slice(start, start + size))
  }
}

const insertCreated = async (database: Database, created: ImportedValues[]) => {
  await inChunks(created, INGREDIENTS_BY_QUERY, async (chunk) => {
    await database.insert(ingredientTable).values(insertValues(ingredientTable, chunk))
  })
}

// Every unit of the measures of each ingredient, as `POST /ingredients` does. A unit it already has stays, as a recipe may use it.
const insertUnits = async (database: Database, ingredients: ImportedIngredient[], references: References) => {
  const stored = await readStored(database)
  const idOf = new Map(stored.map(({ id, sourceFoodId }) => {
    return [sourceFoodId, id]
  }))
  const units = ingredients.flatMap((ingredient) => {
    const ingredientId = idOf.get(ingredient.sourceFoodId)

    return ingredientId === undefined
      ? []
      : unitCodesOf(ingredient, references).map((unitCode) => {
          return { ingredientId, unitCode }
        })
  })

  await inChunks(units, UNITS_BY_QUERY, async (chunk) => {
    await database.insert(ingredientUnitTable).values(insertValues(ingredientUnitTable, chunk))
      .onConflictDoNothing()
  })
}

const readReferences = async (database: Database) => {
  const aisles = await database.select({ code: aisleKindTable.code }).from(aisleKindTable)
    .where(queryCondition(isNull(aisleKindTable.retiredAt)))
  const units = await database.select({ code: unitTable.code, dimension: unitTable.dimension }).from(unitTable)
    .where(queryCondition(isNull(unitTable.retiredAt)))

  return { aisles, units }
}

const readStored = async (database: Database) => {
  return database.select({
    id: ingredientTable.id,
    name: ingredientTable.name,
    sourceFoodId: ingredientTable.sourceFoodId,
    carbs: ingredientTable.carbs,
    defaultAisleCode: ingredientTable.defaultAisleCode,
    defaultUnitCode: ingredientTable.defaultUnitCode,
    fat: ingredientTable.fat,
    fiber: ingredientTable.fiber,
    kcal: ingredientTable.kcal,
    kind: ingredientTable.kind,
    protein: ingredientTable.protein,
  }).from(ingredientTable)
}

const unitCodesOf = ({ measures }: ImportedIngredient, { units }: References) => {
  return units.filter(({ dimension }) => {
    return measures.includes(dimension)
  }).map(({ code }) => {
    return code
  })
}

const updateStored = async (database: Database, updated: StoredIngredient[]) => {
  // Two ingredients may exchange their names: each first takes a name made of its id.
  await inChunks(updated, INGREDIENTS_BY_QUERY, async (chunk) => {
    await database.update(ingredientTable)
      .set(updateSet(ingredientTable, { name: concat('import ', ingredientTable.id) }))
      .where(queryCondition(eqAny(ingredientTable.id, chunk.map(({ id }) => {
        return id
      }))))
  })

  for (const { id, ...values } of updated) {
    // eslint-disable-next-line no-await-in-loop -- One connection runs the statements of a transaction one by one.
    await database.update(ingredientTable)
      .set(updateSet(ingredientTable, { ...values, version: add(ingredientTable.version, 1) }))
      .where(queryCondition(eq(ingredientTable.id, id)))
  }
}

export { importIngredients }
