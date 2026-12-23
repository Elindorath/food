import { drizzle } from 'drizzle-orm/node-postgres'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { PostgresClient } from 'drizzle-pg-dialect/postgres-client'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { Pool } from 'pg'

import { getDatabaseConfig, getMigrationCredentials } from '../config/database-config.ts'

import { aisleKindTable } from './schema/aisle-kind-table.ts'
import { allergenTable } from './schema/allergen-table.ts'
import { dishTypeTable } from './schema/dish-type-table.ts'
import { ingredientAllergenTable } from './schema/ingredient-allergen-table.ts'
import { ingredientTable } from './schema/ingredient-table.ts'
import { ingredientUnitTable } from './schema/ingredient-unit-table.ts'
import { recipeIngredientTable } from './schema/recipe-ingredient-table.ts'
import { recipeRatingTable } from './schema/recipe-rating-table.ts'
import { recipeTable } from './schema/recipe-table.ts'
import { savedRecipeTable } from './schema/saved-recipe-table.ts'
import { stockItemTable } from './schema/stock-item-table.ts'
import { storageLocationKindTable } from './schema/storage-location-kind-table.ts'
import { unitTable } from './schema/unit-table.ts'
import { userIngredientPreferenceTable } from './schema/user-ingredient-preference-table.ts'
import { userTable } from './schema/user-table.ts'

/*
 * Development data, idempotent. User A is the one to set in `DEV_SESSION_USER_ID`.
 * `GET /me/recipes`: A sees A1 to A3 and B1 (saved), newest first; B2 (not saved) and A4 (deleted) stay hidden.
 * Reference data: the units, aisles, dish types and ingredients of the recipe form, and the storage locations.
 * A's stock holds a batch without quantity and one to use within two days of the first seed.
 */
const USER_A = '019b0000-0000-7000-8000-00000000000a'
const USER_B = '019b0000-0000-7000-8000-00000000000b'

const RECIPE_A1 = '019b0000-0001-7000-8000-000000000001'
const RECIPE_A2 = '019b0000-0002-7000-8000-000000000002'
const RECIPE_B1 = '019b0000-0003-7000-8000-000000000003'
const RECIPE_A3 = '019b0000-0004-7000-8000-000000000004'
const RECIPE_B2 = '019b0000-0005-7000-8000-000000000005'
const RECIPE_A4 = '019b0000-0006-7000-8000-000000000006'

const minutes = (value: number) => {
  return Temporal.Duration.from({ minutes: value })
}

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
const recipes = [
  { createdByUserId: USER_A, id: RECIPE_A1, cookDuration: minutes(40), difficulty: 2, dishTypeCode: 'MAIN', photoUrl: 'https://picsum.photos/seed/tarte-poireaux/600/400', prepDuration: minutes(20), servings: 4, title: 'Tarte aux poireaux' },
  { createdByUserId: USER_A, id: RECIPE_A2, cookDuration: minutes(30), difficulty: 1, dishTypeCode: 'STARTER', prepDuration: minutes(15), servings: 4, title: 'Velouté de potimarron' },
  { createdByUserId: USER_B, id: RECIPE_B1, cookDuration: minutes(25), difficulty: 1, dishTypeCode: 'MAIN', photoUrl: 'https://picsum.photos/seed/curry-lentilles/600/400', prepDuration: minutes(10), servings: 4, title: 'Curry de lentilles corail' },
  { createdByUserId: USER_A, id: RECIPE_A3, cookDuration: minutes(180), difficulty: 3, dishTypeCode: 'MAIN', photoUrl: 'https://picsum.photos/seed/boeuf-bourguignon/600/400', prepDuration: minutes(30), servings: 6, title: 'Bœuf bourguignon' },
  { createdByUserId: USER_B, id: RECIPE_B2, cookDuration: minutes(10), difficulty: 1, dishTypeCode: 'DESSERT', prepDuration: minutes(10), servings: 2, title: 'Pain perdu' },
  { createdByUserId: USER_A, id: RECIPE_A4, cookDuration: minutes(45), deletedAt: Temporal.Now.instant(), difficulty: 2, dishTypeCode: 'MAIN', prepDuration: minutes(20), title: 'Gratin supprimé' },
]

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
  { code: 'STARTER', label: 'Entrée', rank: 10 },
  { code: 'MAIN', label: 'Plat', rank: 20 },
  { code: 'DESSERT', label: 'Dessert', rank: 30 },
  { code: 'BREAKFAST', label: 'Petit-déjeuner', rank: 40 },
  { code: 'SNACK', label: 'En-cas', rank: 50 },
]

// Indicative values per 100 g, for development only. Diet rank: 0 vegan, 1 vegetarian, 2 pescatarian, 3 omnivore.
const ingredients = ([
  ['Sel', 'spices', 'pinch', 0, 0, 0, 0, 0, 0],
  ['Fleur de sel', 'spices', 'pinch', 0, 0, 0, 0, 0, 0],
  ['Poivre noir', 'spices', 'pinch', 251, 10.4, 64, 3.3, 25.3, 0],
  ['Cannelle', 'spices', 'tsp', 247, 4, 81, 1.2, 53, 0],
  ['Curry en poudre', 'spices', 'tsp', 325, 14, 58, 14, 53, 0],
  ['Persil', 'produce', 'g', 36, 3, 6.3, 0.8, 3.3, 0],
  ['Poireau', 'produce', 'piece', 61, 1.5, 14.2, 0.3, 1.8, 0],
  ['Oignon', 'produce', 'piece', 40, 1.1, 9.3, 0.1, 1.7, 0],
  ['Ail', 'produce', 'piece', 149, 6.4, 33, 0.5, 2.1, 0],
  ['Carotte', 'produce', 'g', 41, 0.9, 9.6, 0.2, 2.8, 0],
  ['Pomme de terre', 'produce', 'g', 77, 2, 17, 0.1, 2.2, 0],
  ['Tomate', 'produce', 'g', 18, 0.9, 3.9, 0.2, 1.2, 0],
  ['Potimarron', 'produce', 'g', 40, 1, 8, 0.2, 2.5, 0],
  ['Citron', 'produce', 'piece', 29, 1.1, 9.3, 0.3, 2.8, 0],
  ['Céleri', 'produce', 'g', 16, 0.7, 3, 0.2, 1.6, 0],
  ['Champignon de Paris', 'produce', 'g', 22, 3.1, 3.3, 0.3, 1, 0],
  ['Beurre', 'dairy', 'g', 717, 0.9, 0.1, 81, 0, 1],
  ['Lait', 'dairy', 'ml', 64, 3.3, 4.8, 3.6, 0, 1],
  ['Crème fraîche', 'dairy', 'cl', 292, 2.4, 2.8, 30, 0, 1],
  ['Œuf', 'dairy', 'piece', 143, 12.6, 0.7, 9.5, 0, 1],
  ['Gruyère', 'dairy', 'g', 413, 29.8, 0.4, 32.3, 0, 1],
  ['Farine de blé', 'grocery', 'g', 364, 10.3, 76.3, 1, 2.7, 0],
  ['Sucre', 'grocery', 'g', 387, 0, 100, 0, 0, 0],
  ['Huile d’olive', 'grocery', 'tbsp', 884, 0, 0, 100, 0, 0],
  ['Riz', 'grocery', 'g', 360, 7, 79, 0.6, 1.3, 0],
  ['Pâtes', 'grocery', 'g', 371, 13, 75, 1.5, 3.2, 0],
  ['Lentilles corail', 'grocery', 'g', 352, 24, 60, 1.1, 11, 0],
  ['Lait de coco', 'grocery', 'cl', 230, 2.3, 6, 24, 2.2, 0],
  ['Vin rouge', 'grocery', 'cl', 85, 0.1, 2.6, 0, 0, 0],
  ['Pain de mie', 'bakery', 'piece', 265, 9, 49, 3.2, 2.7, 1],
  ['Bœuf à braiser', 'butcher', 'g', 250, 26, 0, 15, 0, 3],
  ['Lardons', 'butcher', 'g', 250, 15, 0.5, 21, 0, 3],
  ['Saumon', 'fishmonger', 'g', 208, 20, 0, 13, 0, 2],
  ['Petits pois', 'frozen', 'g', 81, 5.4, 14, 0.4, 5.7, 0],
] as const).map(([name, defaultAisleCode, defaultUnitCode, kcal, protein, carbs, fat, fiber, dietRank]) => {
  return {
    name,
    carbs: new Decimal(String(carbs)),
    defaultAisleCode,
    defaultUnitCode,
    dietRank,
    fat: new Decimal(String(fat)),
    fiber: new Decimal(String(fiber)),
    kcal: new Decimal(String(kcal)),
    protein: new Decimal(String(protein)),
  }
})

const allergens = [
  { code: 'GLUTEN', label: 'Gluten' },
  { code: 'LACTOSE', label: 'Lactose' },
]

// Allergens of the catalogue's ingredients, by allergen code.
const ingredientsWith = new Map([
  ['GLUTEN', ['Farine de blé', 'Pâtes', 'Pain de mie']],
  ['LACTOSE', ['Beurre', 'Lait', 'Crème fraîche', 'Gruyère']],
])

// Units of the ingredients not measured in every unit of their default unit's dimension.
const unitsOf = new Map<string, string[]>([
  ['Ail', ['g', 'oz', 'piece']],
  ['Beurre', ['g', 'kg', 'oz', 'lb', 'tbsp']],
  ['Cannelle', ['g', 'oz', 'pinch', 'tbsp', 'tsp']],
  ['Citron', ['g', 'oz', 'piece']],
  ['Curry en poudre', ['g', 'oz', 'pinch', 'tbsp', 'tsp']],
  ['Farine de blé', ['g', 'kg', 'oz', 'lb', 'cup', 'tbsp', 'tsp']],
  ['Fleur de sel', ['g', 'oz', 'pinch', 'tsp']],
  ['Oignon', ['g', 'kg', 'oz', 'lb', 'piece']],
  ['Poireau', ['g', 'kg', 'oz', 'lb', 'piece']],
  ['Poivre noir', ['g', 'oz', 'pinch', 'tsp']],
  ['Sel', ['g', 'oz', 'pinch', 'tsp']],
  ['Sucre', ['g', 'kg', 'oz', 'lb', 'cup', 'tbsp', 'tsp']],
  ['Tomate', ['g', 'kg', 'oz', 'lb', 'piece']],
])

// Lines of each recipe as [ingredient name, quantity, unit], in their order.
const recipeLines = [
  [RECIPE_A1, [['Poireau', '3', 'piece'], ['Crème fraîche', '20', 'cl'], ['Œuf', '3', 'piece'], ['Gruyère', '100', 'g'], ['Farine de blé', '250', 'g'], ['Beurre', '125', 'g'], ['Sel', '1', 'pinch']]],
  [RECIPE_A2, [['Potimarron', '1', 'kg'], ['Oignon', '1', 'piece'], ['Crème fraîche', '10', 'cl'], ['Lait', '50', 'cl'], ['Sel', '1', 'pinch']]],
  [RECIPE_B1, [['Lentilles corail', '250', 'g'], ['Lait de coco', '40', 'cl'], ['Oignon', '1', 'piece'], ['Tomate', '400', 'g'], ['Curry en poudre', '2', 'tsp']]],
  [RECIPE_A3, [['Bœuf à braiser', '1.5', 'kg'], ['Vin rouge', '75', 'cl'], ['Lardons', '200', 'g'], ['Carotte', '500', 'g'], ['Oignon', '2', 'piece'], ['Champignon de Paris', '250', 'g']]],
  [RECIPE_B2, [['Pain de mie', '4', 'piece'], ['Œuf', '2', 'piece'], ['Lait', '25', 'cl'], ['Sucre', '30', 'g'], ['Beurre', '20', 'g']]],
] as const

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

const toRecipeIngredients = (idOf: (name: string) => string) => {
  return recipeLines.flatMap(([recipeId, lines]) => {
    return lines.map(([name, quantity, unitCode], index) => {
      return { ingredientId: idOf(name), recipeId, position: index + 1, quantity: new Decimal(quantity), unitCode }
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

await database.transaction(async (transaction) => {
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
})

await database.transaction(async (transaction) => {
  const idOf = ingredientIdOf(await transaction.select({ id: ingredientTable.id, name: ingredientTable.name }).from(ingredientTable))
  const storedAllergens = await transaction.select({ id: allergenTable.id, code: allergenTable.code }).from(allergenTable)
  const allergenIdOf = new Map(storedAllergens.map(({ id, code }) => {
    return [code, id]
  }))

  await transaction.insert(ingredientAllergenTable).values(insertValues(ingredientAllergenTable, toIngredientAllergens(idOf, allergenIdOf)))
    .onConflictDoNothing()
})

await database.transaction(async (transaction) => {
  await transaction.insert(userTable).values(insertValues(userTable, [{ id: USER_A }, { id: USER_B }]))
    .onConflictDoNothing()
  await transaction.insert(recipeTable).values(insertValues(recipeTable, recipes))
    .onConflictDoNothing()

  const idOf = ingredientIdOf(await transaction.select({ id: ingredientTable.id, name: ingredientTable.name }).from(ingredientTable))

  await transaction.insert(ingredientUnitTable).values(insertValues(ingredientUnitTable, toIngredientUnits(idOf)))
    .onConflictDoNothing()
  await transaction.insert(recipeIngredientTable).values(insertValues(recipeIngredientTable, toRecipeIngredients(idOf)))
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
