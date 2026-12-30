import { add } from 'drizzle-pg-dialect/arithmetic/arithmetic'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { concat } from 'drizzle-pg-dialect/concat/concat'
import { eqAny } from 'drizzle-pg-dialect/eq-any/eq-any'
import { isNotNull, isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'

import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { allergenTable } from '../database/schema/allergen-table.ts'
import { ingredientAllergenTable } from '../database/schema/ingredient-allergen-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { ingredientUnitTable } from '../database/schema/ingredient-unit-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'

import { planImport } from './import-plan.ts'

import type { NodePgQueryResultHKT } from 'drizzle-orm/node-postgres'
import type { PgDatabase } from 'drizzle-orm/pg-core'

import type { ImportedValues, StoredIngredient } from './import-plan.ts'
import type { ImportedIngredient } from './ingredient-file-schema.ts'

type Database = Pick<PgDatabase<NodePgQueryResultHKT, { [name: string]: unknown; }>, 'delete' | 'insert' | 'select' | 'update'>

// PostgreSQL takes 65,535 parameters in a query.
const INGREDIENTS_BY_QUERY = 2_000
const COMPONENTS_BY_QUERY = 10_000

type IngredientWithId = { id: string; ingredient: ImportedIngredient; }

type References = Awaited<ReturnType<typeof readReferences>>

// An unknown aisle or allergen, or a default unit that is not one of the units, stops the import before it writes.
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

    const unknownAllergen = Object.keys(ingredient.allergens).find((code) => {
      return !references.allergenIds.has(code)
    })

    if (unknownAllergen !== undefined) {
      throw new Error(`${ingredient.sourceFoodId}: unknown allergen « ${unknownAllergen} »`)
    }
  }
}

/*
 * Creates the ingredients of a file, or brings up to date those of a previous import. It deletes nothing: a recipe may use
 * an ingredient that left the file. It leaves alone those an administrator corrected. To call in a transaction.
 */
const importIngredients = async (database: Database, ingredients: ImportedIngredient[]) => {
  const references = await readReferences(database)

  checkReferences(ingredients, references)

  const curatedIds = await readCuratedIds(database)
  const { created, kept, skipped, unchangedCount, updated } = planImport(await readStored(database), ingredients, curatedIds)

  await updateStored(database, updated)
  await insertCreated(database, created)

  const imported = withIds(await readStored(database), ingredients).filter(({ id }) => {
    return !curatedIds.has(id)
  })

  await insertUnits(database, imported, references)
  await replaceAllergens(database, imported, references)

  return {
    createdCount: created.length,
    keptCount: kept.length,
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
const insertUnits = async (database: Database, imported: IngredientWithId[], references: References) => {
  const units = imported.flatMap(({ id, ingredient }) => {
    return unitCodesOf(ingredient, references).map((unitCode) => {
      return { ingredientId: id, unitCode }
    })
  })

  await inChunks(units, COMPONENTS_BY_QUERY, async (chunk) => {
    await database.insert(ingredientUnitTable).values(insertValues(ingredientUnitTable, chunk))
      .onConflictDoNothing()
  })
}

// The ingredients an administrator corrected.
const readCuratedIds = async (database: Database) => {
  const rows = await database.select({ id: ingredientTable.id }).from(ingredientTable)
    .where(queryCondition(isNotNull(ingredientTable.curatedAt)))

  return new Set(rows.map(({ id }) => {
    return id
  }))
}

const readReferences = async (database: Database) => {
  const aisles = await database.select({ code: aisleKindTable.code }).from(aisleKindTable)
    .where(queryCondition(isNull(aisleKindTable.retiredAt)))
  const units = await database.select({ code: unitTable.code, dimension: unitTable.dimension }).from(unitTable)
    .where(queryCondition(isNull(unitTable.retiredAt)))
  const allergens = await database.select({ id: allergenTable.id, code: allergenTable.code }).from(allergenTable)
  const allergenIds = new Map(allergens.map(({ id, code }) => {
    return [code, id]
  }))

  return { aisles, allergenIds, units }
}

const readStored = async (database: Database) => {
  return database.select({
    id: ingredientTable.id,
    name: ingredientTable.name,
    sourceFoodId: ingredientTable.sourceFoodId,
    carbs: ingredientTable.carbs,
    defaultAisleCode: ingredientTable.defaultAisleCode,
    defaultUnitCode: ingredientTable.defaultUnitCode,
    dietRank: ingredientTable.dietRank,
    fat: ingredientTable.fat,
    fiber: ingredientTable.fiber,
    kcal: ingredientTable.kcal,
    kind: ingredientTable.kind,
    protein: ingredientTable.protein,
  }).from(ingredientTable)
}

// The allergens of the file take the place of those the ingredients had. One it does not know gets a line too, uncertain.
const replaceAllergens = async (database: Database, imported: IngredientWithId[], { allergenIds }: References) => {
  const lines = imported.flatMap(({ id, ingredient }) => {
    return Object.entries(ingredient.allergens).flatMap(([code, isPresent]) => {
      const allergenId = allergenIds.get(code)

      return (allergenId === undefined || isPresent === false)
        ? []
        : { allergenId, ingredientId: id, isCertain: isPresent !== null }
    })
  })

  await inChunks(imported, COMPONENTS_BY_QUERY, async (chunk) => {
    await database.delete(ingredientAllergenTable).where(queryCondition(eqAny(ingredientAllergenTable.ingredientId, chunk.map(({ id }) => {
      return id
    }))))
  })
  await inChunks(lines, COMPONENTS_BY_QUERY, async (chunk) => {
    await database.insert(ingredientAllergenTable).values(insertValues(ingredientAllergenTable, chunk))
  })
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

// The ingredients the import created or found. A line left out has none.
const withIds = (stored: StoredIngredient[], ingredients: ImportedIngredient[]): IngredientWithId[] => {
  const idOf = new Map(stored.map(({ id, sourceFoodId }) => {
    return [sourceFoodId, id]
  }))

  return ingredients.flatMap((ingredient) => {
    const id = idOf.get(ingredient.sourceFoodId)

    return id === undefined ? [] : { id, ingredient }
  })
}

export { importIngredients }
