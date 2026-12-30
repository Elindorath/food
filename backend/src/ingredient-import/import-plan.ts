import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'

import type { ingredientTable } from '../database/schema/ingredient-table.ts'

import { comparableName } from './comparable-name.ts'

import type { ImportedIngredient } from './ingredient-file-schema.ts'

const importedColumns = ['carbs', 'defaultAisleCode', 'defaultUnitCode', 'dietRank', 'fat', 'fiber', 'kcal', 'kind', 'name', 'protein', 'sourceFoodId'] as const

type ImportedValues = Pick<typeof ingredientTable.$inferSelect, typeof importedColumns[number]>

type ImportPlan = {
  created: ImportedValues[];
  // Corrected by an administrator since: the ingredient stays as it is.
  kept: ImportedIngredient[];
  // Named like an ingredient that is not from the file, which stays as it is.
  skipped: ImportedIngredient[];
  unchangedCount: number;
  updated: StoredIngredient[];
}

type StoredIngredient = ImportedValues & { id: string; }

// The scale of the nutrition columns.
const NUTRITION_SCALE = 1

const isSame = (stored: ImportedValues, values: ImportedValues) => {
  return importedColumns.every((column) => {
    return String(stored[column]) === String(values[column])
  })
}

/*
 * What an import changes. An ingredient is found by its source food; failing that, by its name when the source food it had
 * has left the file. An ingredient of another origin (a user, the seed), or in `curatedIds`, keeps its name and its values.
 */
const planImport = (stored: StoredIngredient[], ingredients: ImportedIngredient[], curatedIds: ReadonlySet<string> = new Set()): ImportPlan => {
  const fileIds = new Set(ingredients.map(({ sourceFoodId }) => {
    return sourceFoodId
  }))
  const bySourceFoodId = new Map(stored.map((ingredient) => {
    return [ingredient.sourceFoodId, ingredient]
  }))
  // Those that keep their name: the file does not name them by their source food, or an administrator corrected them.
  const othersByName = new Map(stored.filter(({ id, sourceFoodId }) => {
    return sourceFoodId === null || !fileIds.has(sourceFoodId) || curatedIds.has(id)
  }).map((ingredient) => {
    return [comparableName(ingredient.name), ingredient]
  }))
  const matches = ingredients.map((ingredient) => {
    const namesake = othersByName.get(comparableName(ingredient.name))
    const current = bySourceFoodId.get(ingredient.sourceFoodId) ?? namesake
    const isTaken = namesake !== undefined && (namesake.sourceFoodId === null || namesake !== current)

    const isKept = !isTaken && current !== undefined && curatedIds.has(current.id)

    return { current, ingredient, isKept, isTaken, values: toValues(ingredient) }
  })
  const importable = matches.filter(({ isKept, isTaken }) => {
    return !isKept && !isTaken
  })
  const created = importable.filter(({ current }) => {
    return current === undefined
  }).map(({ values }) => {
    return values
  })
  const updated = importable.flatMap(({ current, values }) => {
    const isChanged = current !== undefined && !isSame(current, values)

    return isChanged ? { id: current.id, ...values } : []
  })

  return {
    created,
    kept: matches.filter(({ isKept }) => {
      return isKept
    }).map(({ ingredient }) => {
      return ingredient
    }),
    skipped: matches.filter(({ isTaken }) => {
      return isTaken
    }).map(({ ingredient }) => {
      return ingredient
    }),
    unchangedCount: importable.length - created.length - updated.length,
    updated,
  }
}

const toNutrition = (value: number | null) => {
  if (value === null) {
    return null
  }

  const exact = new Decimal(String(value))

  return exact.decimalPlaces(NUTRITION_SCALE)
}

const toValues = (ingredient: ImportedIngredient): ImportedValues => {
  return {
    name: ingredient.name,
    sourceFoodId: ingredient.sourceFoodId,
    carbs: toNutrition(ingredient.carbs),
    defaultAisleCode: ingredient.aisle,
    defaultUnitCode: ingredient.unit,
    dietRank: ingredient.dietRank,
    fat: toNutrition(ingredient.fat),
    fiber: toNutrition(ingredient.fiber),
    kcal: toNutrition(ingredient.kcal),
    kind: ingredient.kind,
    protein: toNutrition(ingredient.protein),
  }
}

export { importedColumns, planImport }
export type { ImportedValues, StoredIngredient }
