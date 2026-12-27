import { readFile } from 'node:fs/promises'
import { URL } from 'node:url'

import { drizzle } from 'drizzle-orm/node-postgres'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { PostgresClient } from 'drizzle-pg-dialect/postgres-client'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { Pool } from 'pg'

import { getDatabaseConfig, getMigrationCredentials } from '../config/database-config.ts'
import { toPhotoSizes } from '../photos/photo-sizes.ts'

import { aisleKindTable } from './schema/aisle-kind-table.ts'
import { allergenTable } from './schema/allergen-table.ts'
import { climateZoneTable } from './schema/climate-zone-table.ts'
import { dishTypeTable } from './schema/dish-type-table.ts'
import { ingredientAllergenTable } from './schema/ingredient-allergen-table.ts'
import { ingredientSeasonTable } from './schema/ingredient-season-table.ts'
import { ingredientTable } from './schema/ingredient-table.ts'
import { ingredientUnitTable } from './schema/ingredient-unit-table.ts'
import { photoTable } from './schema/photo-table.ts'
import { recipeIngredientTable } from './schema/recipe-ingredient-table.ts'
import { recipeRatingTable } from './schema/recipe-rating-table.ts'
import { recipeStepTable } from './schema/recipe-step-table.ts'
import { recipeTable } from './schema/recipe-table.ts'
import { savedRecipeTable } from './schema/saved-recipe-table.ts'
import { stockItemTable } from './schema/stock-item-table.ts'
import { storageLocationKindTable } from './schema/storage-location-kind-table.ts'
import { unitTable } from './schema/unit-table.ts'
import { userIdentityTable } from './schema/user-identity-table.ts'
import { userIngredientPreferenceTable } from './schema/user-ingredient-preference-table.ts'
import { userTable } from './schema/user-table.ts'
import { allergens, climateZones, ingredients, ingredientSeasons, ingredientsWith, unitsOf } from './seed-ingredients.ts'
import { PHOTO_IDS, RECIPE_A1, RECIPE_A2, RECIPE_B1, RECIPE_COOKIES, RECIPE_PANCAKES, RECIPE_ROAST_CHICKEN, recipeLines, recipes, recipeSteps, USER_A, USER_B } from './seed-recipes.ts'

/*
 * Development data, idempotent. User A is the one to set in `DEV_SESSION_USER_ID`.
 * The ingredients are in `seed-ingredients.ts`, the recipes and photos in `seed-recipes.ts`.
 * Reference data: the units, aisles, dish types and ingredients of the recipe form, and the storage locations.
 * A's stock holds a batch without quantity and one to use within two days of the first seed.
 */
const databaseConfig = getDatabaseConfig()
const migrationCredentials = getMigrationCredentials()

// The owner of the tables: `app_runtime` may not write every table.
const pool = new Pool({
  Client: PostgresClient,
  database: databaseConfig.database,
  host: databaseConfig.host,
  options: '-c DateStyle=ISO -c IntervalStyle=postgres',
  password: migrationCredentials.password,
  port: databaseConfig.port,
  ssl: databaseConfig.useTLS ? { rejectUnauthorized: false } : false,
  user: migrationCredentials.username,
})
const database = drizzle(pool, { casing: 'snake_case' })

// cspell:disable -- French sample data.
/* eslint-disable @typescript-eslint/no-magic-numbers, sonarjs/no-duplicate-string -- Sample data, whose names repeat between ingredients and recipe lines. */
const units = [
  { abbreviation: 'g', code: 'g', dimension: 'MASS' as const, label: 'gramme', system: 'METRIC' as const, toBase: new Decimal('1') },
  { abbreviation: 'kg', code: 'kg', dimension: 'MASS' as const, label: 'kilogramme', system: 'METRIC' as const, toBase: new Decimal('1000') },
  { abbreviation: 'ml', code: 'ml', dimension: 'VOLUME' as const, label: 'millilitre', system: 'METRIC' as const, toBase: new Decimal('1') },
  { abbreviation: 'cl', code: 'cl', dimension: 'VOLUME' as const, label: 'centilitre', system: 'METRIC' as const, toBase: new Decimal('10') },
  { abbreviation: 'l', code: 'l', dimension: 'VOLUME' as const, label: 'litre', system: 'METRIC' as const, toBase: new Decimal('1000') },
  { abbreviation: 'oz', code: 'oz', dimension: 'MASS' as const, label: 'once', system: 'US' as const, toBase: new Decimal('28.349523125') },
  { abbreviation: 'lb', code: 'lb', dimension: 'MASS' as const, label: 'livre', system: 'US' as const, toBase: new Decimal('453.59237') },
  { abbreviation: 'fl oz', code: 'fl-oz', dimension: 'VOLUME' as const, label: 'once liquide', system: 'US' as const, toBase: new Decimal('29.5735295625') },
  { abbreviation: 'cup', code: 'cup', dimension: 'VOLUME' as const, label: 'tasse américaine', system: 'US' as const, toBase: new Decimal('236.5882365') },
  { abbreviation: 'c. à s.', code: 'tbsp', dimension: 'VOLUME' as const, label: 'cuillère à soupe', toBase: new Decimal('15') },
  { abbreviation: 'c. à c.', code: 'tsp', dimension: 'VOLUME' as const, label: 'cuillère à café', toBase: new Decimal('5') },
  { abbreviation: '', code: 'pinch', dimension: 'COUNT' as const, label: 'pincée' },
  { abbreviation: '', code: 'piece', dimension: 'COUNT' as const, label: 'pièce' },
]

const storageLocationKinds = [
  { code: 'fridge', label: 'Frigo', rank: 10 },
  { code: 'freezer', label: 'Congélateur', rank: 20 },
  { code: 'pantry', label: 'Placard', rank: 30 },
  { code: 'produce', label: 'Fruits et légumes', rank: 40 },
]

const aisleKinds = [
  { code: 'produce', defaultStorageLocationCode: 'produce', label: 'Fruits et légumes', rank: 10 },
  { code: 'dairy', defaultStorageLocationCode: 'fridge', label: 'Crèmerie', rank: 20 },
  { code: 'butcher', defaultStorageLocationCode: 'fridge', label: 'Boucherie', rank: 30 },
  { code: 'fishmonger', defaultStorageLocationCode: 'fridge', label: 'Poissonnerie', rank: 40 },
  { code: 'bakery', defaultStorageLocationCode: 'pantry', label: 'Boulangerie', rank: 50 },
  { code: 'grocery', defaultStorageLocationCode: 'pantry', label: 'Épicerie', rank: 60 },
  { code: 'spices', defaultStorageLocationCode: 'pantry', label: 'Épices et condiments', rank: 70 },
  { code: 'frozen', defaultStorageLocationCode: 'freezer', label: 'Surgelés', rank: 80 },
]

const dishTypes = [
  { photoId: PHOTO_IDS['dish-type-starter'], code: 'STARTER', label: 'Entrée', rank: 10 },
  { photoId: PHOTO_IDS['dish-type-main'], code: 'MAIN', label: 'Plat', rank: 20 },
  { photoId: PHOTO_IDS['dish-type-dessert'], code: 'DESSERT', label: 'Dessert', rank: 30 },
  { photoId: PHOTO_IDS['dish-type-breakfast'], code: 'BREAKFAST', label: 'Petit-déjeuner', rank: 40 },
  { photoId: PHOTO_IDS['dish-type-snack'], code: 'SNACK', label: 'En-cas', rank: 50 },
]

// Never bought for planned meals by the development user.
const staples = ['Sel', 'Poivre noir', 'Huile d’olive']

const STOCK_COUNTED_AT = Temporal.Instant.from('2026-12-01T09:00:00Z')

// Id, ingredient, quantity and unit (null when not known), location, days from the seed to its best-before date.
const stockLines = [
  ['019b0000-0000-7000-8000-0000000005a1', 'Beurre', '125', 'g', 'fridge', null],
  ['019b0000-0000-7000-8000-0000000005a2', 'Crème fraîche', '20', 'cl', 'fridge', 2],
  ['019b0000-0000-7000-8000-0000000005a3', 'Œuf', '6', 'piece', 'fridge', 12],
  ['019b0000-0000-7000-8000-0000000005a4', 'Petits pois', '400', 'g', 'freezer', null],
  ['019b0000-0000-7000-8000-0000000005a5', 'Riz', '500', 'g', 'pantry', null],
  ['019b0000-0000-7000-8000-0000000005a6', 'Pâtes', '250', 'g', 'pantry', null],
  ['019b0000-0000-7000-8000-0000000005a7', 'Oignon', '3', 'piece', 'produce', null],
  ['019b0000-0000-7000-8000-0000000005a8', 'Persil', null, null, 'produce', 4],
] as const

const RATED_AT = Temporal.Instant.from('2026-12-01T20:00:00Z')

const ratings = [
  { recipeId: RECIPE_A1, userId: USER_A, changedAt: RATED_AT, remark: 'Parfait avec une pincée de fleur de sel.', value: 4 },
  { recipeId: RECIPE_A1, userId: USER_B, changedAt: RATED_AT, remark: null, value: 5 },
  { recipeId: RECIPE_A2, userId: USER_A, changedAt: RATED_AT, remark: 'Un peu moins de sucre la prochaine fois.', value: 3 },
  { recipeId: RECIPE_B1, userId: USER_B, changedAt: RATED_AT, remark: null, value: 4 },
  { recipeId: RECIPE_PANCAKES, userId: USER_B, changedAt: RATED_AT, remark: null, value: 5 },
  { recipeId: RECIPE_COOKIES, userId: USER_B, changedAt: RATED_AT, remark: null, value: 4 },
  { recipeId: RECIPE_ROAST_CHICKEN, userId: USER_A, changedAt: RATED_AT, remark: null, value: 5 },
]
/* eslint-enable @typescript-eslint/no-magic-numbers, sonarjs/no-duplicate-string */
// cspell:enable

// Recipe lines and staples name their ingredients, whose ids the database generates.
const ingredientIdOf = (stored: Array<{ id: string; name: string; }>) => {
  const ids = new Map(stored.map(({ id, name }) => {
    return [name, id]
  }))

  return (name: string) => {
    const id = ids.get(name)

    if (id === undefined) {
      throw new Error(`Unknown seed ingredient: ${name}`)
    }

    return id
  }
}

const toIngredientAllergens = (idOf: (name: string) => string, allergenIdOf: Map<string, string>) => {
  return [...ingredientsWith].flatMap(([code, names]) => {
    const allergenId = allergenIdOf.get(code)

    if (allergenId === undefined) {
      throw new Error(`Unknown seed allergen: ${code}`)
    }

    return names.map((name) => {
      return { allergenId, ingredientId: idOf(name) }
    })
  })
}

const toIngredientSeasons = (idOf: (name: string) => string) => {
  return ingredientSeasons.map(({ name, ...season }) => {
    return { ingredientId: idOf(name), ...season }
  })
}

// Every unit of the default unit's dimension, but a count unit alone: a pinch is not a piece.
const toIngredientUnits = (idOf: (name: string) => string) => {
  return ingredients.flatMap(({ name, defaultUnitCode }) => {
    const dimension = units.find(({ code }) => {
      return code === defaultUnitCode
    })?.dimension
    const ofDimension = dimension === 'COUNT'
      ? [defaultUnitCode]
      : units.filter((unit) => {
          return unit.dimension === dimension
        }).map(({ code }) => {
          return code
        })

    return (unitsOf.get(name) ?? ofDimension).map((unitCode) => {
      return { ingredientId: idOf(name), unitCode }
    })
  })
}

// The photo of a recipe belongs to its author, that of a dish type to nobody.
const toPhotos = async () => {
  const authors = new Map(recipes.map(({ createdByUserId, photoId }) => {
    return [photoId, createdByUserId]
  }))

  return Promise.all(Object.entries(PHOTO_IDS).map(async ([name, id]) => {
    const sizes = await toPhotoSizes(await readFile(new URL(`../../assets/photos/${name}.jpg`, import.meta.url)))

    if (sizes === undefined) {
      throw new Error(`Unreadable seed photo: ${name}`)
    }

    return { createdByUserId: authors.get(id) ?? null, id, ...sizes }
  }))
}

const toRecipeIngredients = (idOf: (name: string) => string) => {
  return recipeLines.flatMap(([recipeId, lines]) => {
    return lines.map(([name, quantity, unitCode], index) => {
      return { ingredientId: idOf(name), recipeId, position: index + 1, quantity: new Decimal(quantity), unitCode }
    })
  })
}

const toRecipeSteps = () => {
  return recipeSteps.flatMap(([recipeId, steps]) => {
    return steps.map(([instruction, duration], index) => {
      return { recipeId, duration: duration === null ? null : Temporal.Duration.from({ minutes: duration }), instruction, position: index + 1 }
    })
  })
}

const toStaplePreferences = (idOf: (name: string) => string) => {
  return staples.map((name) => {
    return { ingredientId: idOf(name), userId: USER_A, isStaple: true }
  })
}

const toStockItems = (idOf: (name: string) => string) => {
  const today = Temporal.Now.plainDateISO()

  return stockLines.map(([id, name, quantity, unitCode, locationCode, bestBeforeDays]) => {
    return {
      id,
      ingredientId: idOf(name),
      userId: USER_A,
      bestBefore: bestBeforeDays === null ? null : today.add({ days: bestBeforeDays }),
      bestBeforeChangedAt: STOCK_COUNTED_AT,
      locationChangedAt: STOCK_COUNTED_AT,
      locationCode,
      quantity: quantity === null ? null : new Decimal(quantity),
      quantityChangedAt: STOCK_COUNTED_AT,
      unitCode,
    }
  })
}

const photos = await toPhotos()

await database.transaction(async (transaction) => {
  await transaction.insert(userTable).values(insertValues(userTable, [{ id: USER_A }, { id: USER_B }]))
    .onConflictDoNothing()
  await transaction.insert(userIdentityTable).values(insertValues(userIdentityTable, [
    { name: 'Alice', userId: USER_A, email: 'alice@example.com' },
    { name: 'Bob', userId: USER_B, email: 'bob@example.com' },
  ]))
    .onConflictDoNothing()
  await transaction.insert(photoTable).values(insertValues(photoTable, photos))
    .onConflictDoNothing()
  await transaction.insert(unitTable).values(insertValues(unitTable, units))
    .onConflictDoNothing()
  await transaction.insert(storageLocationKindTable).values(insertValues(storageLocationKindTable, storageLocationKinds))
    .onConflictDoNothing()
  await transaction.insert(aisleKindTable).values(insertValues(aisleKindTable, aisleKinds))
    .onConflictDoNothing()
  await transaction.insert(dishTypeTable).values(insertValues(dishTypeTable, dishTypes))
    .onConflictDoNothing()
  await transaction.insert(ingredientTable).values(insertValues(ingredientTable, ingredients))
    .onConflictDoNothing()
  await transaction.insert(allergenTable).values(insertValues(allergenTable, allergens))
    .onConflictDoNothing()
  await transaction.insert(climateZoneTable).values(insertValues(climateZoneTable, climateZones))
    .onConflictDoNothing()
})

await database.transaction(async (transaction) => {
  const idOf = ingredientIdOf(await transaction.select({ id: ingredientTable.id, name: ingredientTable.name }).from(ingredientTable))
  const storedAllergens = await transaction.select({ id: allergenTable.id, code: allergenTable.code }).from(allergenTable)
  const allergenIdOf = new Map(storedAllergens.map(({ id, code }) => {
    return [code, id]
  }))

  await transaction.insert(ingredientAllergenTable).values(insertValues(ingredientAllergenTable, toIngredientAllergens(idOf, allergenIdOf)))
    .onConflictDoNothing()
  await transaction.insert(ingredientSeasonTable).values(insertValues(ingredientSeasonTable, toIngredientSeasons(idOf)))
    .onConflictDoNothing()
})

await database.transaction(async (transaction) => {
  await transaction.insert(recipeTable).values(insertValues(recipeTable, recipes))
    .onConflictDoNothing()

  const idOf = ingredientIdOf(await transaction.select({ id: ingredientTable.id, name: ingredientTable.name }).from(ingredientTable))

  await transaction.insert(ingredientUnitTable).values(insertValues(ingredientUnitTable, toIngredientUnits(idOf)))
    .onConflictDoNothing()
  await transaction.insert(recipeIngredientTable).values(insertValues(recipeIngredientTable, toRecipeIngredients(idOf)))
    .onConflictDoNothing()
  await transaction.insert(recipeStepTable).values(insertValues(recipeStepTable, toRecipeSteps()))
    .onConflictDoNothing()
  await transaction.insert(userIngredientPreferenceTable).values(insertValues(userIngredientPreferenceTable, toStaplePreferences(idOf)))
    .onConflictDoNothing()
  await transaction.insert(stockItemTable).values(insertValues(stockItemTable, toStockItems(idOf)))
    .onConflictDoNothing()
  await transaction.insert(savedRecipeTable).values(insertValues(savedRecipeTable, [{ recipeId: RECIPE_B1, userId: USER_A }]))
    .onConflictDoNothing()
  await transaction.insert(recipeRatingTable).values(insertValues(recipeRatingTable, ratings))
    .onConflictDoNothing()
})

await pool.end()
