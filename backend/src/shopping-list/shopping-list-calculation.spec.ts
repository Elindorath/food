import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { describe, expect, it } from 'vitest'

import { computeShoppingList } from './shopping-list-calculation.ts'

import type { AddedNeed, Coverage, IngredientInfo, MealNeed, RecipeNeed, ShoppingInput, StockBatch } from './shopping-list-calculation.ts'

const FLOUR = '019b0f7e-0000-7000-8000-0000000f0001'
const EGG = '019b0f7e-0000-7000-8000-0000000f0002'
const MILK = '019b0f7e-0000-7000-8000-0000000f0003'
const SALT = '019b0f7e-0000-7000-8000-0000000f0004'
const APPLE = '019b0f7e-0000-7000-8000-0000000f0005'

const PANCAKES = '019b0f7e-0000-7000-8000-0000000a0001'
const CAKE = '019b0f7e-0000-7000-8000-0000000a0002'
const COOKIES = '019b0f7e-0000-7000-8000-0000000a0003'

const MEAL_1 = '019b0f7e-0001-7000-8000-0000000e0001'
const MEAL_2 = '019b0f7e-0002-7000-8000-0000000e0002'

const MONDAY = Temporal.PlainDate.from('2026-12-21')

const units: ShoppingInput['units'] = new Map([
  ['cup', { dimension: 'VOLUME', toBase: new Decimal(250) }],
  ['g', { dimension: 'MASS', toBase: new Decimal(1) }],
  ['kg', { dimension: 'MASS', toBase: new Decimal(1_000) }],
  ['ml', { dimension: 'VOLUME', toBase: new Decimal(1) }],
  ['piece', { dimension: 'COUNT', toBase: null }],
])

const ingredients = new Map<string, IngredientInfo>([
  [APPLE, { name: 'Apples', aisleCode: 'produce', aisleRank: 10, staple: false, unitCode: 'piece' }],
  [EGG, { name: 'Eggs', aisleCode: 'dairy', aisleRank: 20, staple: false, unitCode: 'piece' }],
  [FLOUR, { name: 'Flour', aisleCode: 'grocery', aisleRank: 60, staple: false, unitCode: 'g' }],
  [MILK, { name: 'Milk', aisleCode: 'dairy', aisleRank: 20, staple: false, unitCode: 'ml' }],
  [SALT, { name: 'Salt', aisleCode: 'spices', aisleRank: 70, staple: true, unitCode: 'g' }],
])

const added = (ingredientId: string, overrides: Partial<AddedNeed> = {}): AddedNeed => {
  return { ingredientId, quantity: null, status: 'PENDING', unitCode: null, ...overrides }
}

const batch = (ingredientId: string, quantity?: [string, string]): StockBatch => {
  return { ingredientId, quantity: quantity === undefined ? null : new Decimal(quantity[0]), unitCode: quantity?.[1] ?? null }
}

const compute = (input: Partial<ShoppingInput>) => {
  return computeList(input).items
}

const computeList = (input: Partial<ShoppingInput>) => {
  return computeShoppingList({ added: [], coverages: [], gramsPerUnit: new Map(), ingredients, mealNeeds: [], recipeNeeds: [], stock: [], units, ...input })
}

// 250 g of flour for MEAL_1, checked unless `overrides` says otherwise.
const flourCoverage = (overrides: Partial<Coverage> = {}): Coverage => {
  return { ingredientId: FLOUR, mealPlanEntryId: MEAL_1, quantity: new Decimal(250), status: 'CHECKED', unitCode: 'g', ...overrides }
}

const lineOf = (items: ReturnType<typeof compute>, ingredientId: string) => {
  return items.filter((item) => {
    return item.ingredientId === ingredientId
  }).map(({ quantity, status, unitCode }) => {
    return { quantity, status, unitCode }
  })
}

const need = ([ingredientId, quantity, unitCode]: [string, string, string], overrides: Partial<MealNeed> = {}): MealNeed => {
  return {
    ingredientId,
    mealPlanEntryId: MEAL_1,
    recipeId: PANCAKES,
    date: MONDAY,
    mealServings: 4,
    quantity: new Decimal(quantity),
    recipeServings: 4,
    recipeTitle: 'Pancakes',
    slot: 'DINNER',
    unitCode,
    ...overrides,
  }
}

const recipeNeed = ([ingredientId, quantity, unitCode]: [string, string, string], overrides: Partial<RecipeNeed> = {}): RecipeNeed => {
  return { ingredientId, recipeId: COOKIES, quantity: new Decimal(quantity), recipeTitle: 'Cookies', status: 'PENDING', unitCode, ...overrides }
}

describe(computeShoppingList, () => {
  it('should scale each need to the servings of its meal and sum the needs in the ingredient unit', () => {
    expect.assertions(1)

    const items = compute({
      mealNeeds: [
        need([FLOUR, '250', 'g'], { mealServings: 2 }),
        need([FLOUR, '1', 'kg'], { mealPlanEntryId: MEAL_2, recipeId: CAKE, recipeServings: 8, recipeTitle: 'Cake' }),
      ],
    })

    expect(lineOf(items, FLOUR)).toStrictEqual([{ quantity: 625, status: 'TO_BUY', unitCode: 'g' }])
  })

  it('should convert through the grams of an ingredient, and keep a line per unit that does not convert', () => {
    expect.assertions(2)

    const items = compute({
      gramsPerUnit: new Map([[`${APPLE}:piece`, new Decimal(150)]]),
      mealNeeds: [
        need([APPLE, '300', 'g']),
        need([APPLE, '1', 'piece'], { mealPlanEntryId: MEAL_2 }),
        need([MILK, '200', 'ml']),
        need([MILK, '100', 'g'], { mealPlanEntryId: MEAL_2 }),
      ],
    })

    expect(lineOf(items, APPLE)).toStrictEqual([{ quantity: 3, status: 'TO_BUY', unitCode: 'piece' }])
    expect(lineOf(items, MILK)).toStrictEqual([{ quantity: 100, status: 'TO_BUY', unitCode: 'g' }, { quantity: 200, status: 'TO_BUY', unitCode: 'ml' }])
  })

  it('should round up a count to the unit, leave staples out, and order lines by aisle rank, then name', () => {
    expect.assertions(1)

    const items = compute({
      mealNeeds: [need([EGG, '3', 'piece'], { mealServings: 3 }), need([SALT, '5', 'g']), need([MILK, '500', 'ml']), need([FLOUR, '200', 'g'])],
    })

    expect(items.map(({ name, quantity }) => {
      return [name, quantity]
    })).toStrictEqual([['Eggs', 3], ['Milk', 500], ['Flour', 200]])
  })

  it('should put a checked line in the cart, then to buy again for what a meal planned since needs', () => {
    expect.assertions(2)

    const mealNeeds = [need([FLOUR, '250', 'g'])]
    const coverages = [flourCoverage()]

    expect(lineOf(compute({ coverages, mealNeeds }), FLOUR)).toStrictEqual([{ quantity: 250, status: 'CHECKED', unitCode: 'g' }])
    expect(lineOf(compute({ coverages, mealNeeds: [...mealNeeds, need([FLOUR, '100', 'g'], { mealPlanEntryId: MEAL_2 })] }), FLOUR))
      .toStrictEqual([{ quantity: 100, status: 'TO_BUY', unitCode: 'g' }])
  })

  it('should bring a removed need back for the difference when its servings grow', () => {
    expect.assertions(2)

    const coverages = [flourCoverage({ status: 'REMOVED' })]

    expect(compute({ coverages, mealNeeds: [need([FLOUR, '250', 'g'])] })).toStrictEqual([])
    expect(lineOf(compute({ coverages, mealNeeds: [need([FLOUR, '250', 'g'], { mealServings: 6 })] }), FLOUR))
      .toStrictEqual([{ quantity: 125, status: 'TO_BUY', unitCode: 'g' }])
  })

  it('should add a need added by hand to its line, show one without quantity, and leave a removed one out', () => {
    expect.assertions(3)

    const withQuantity = compute({ added: [added(FLOUR, { quantity: new Decimal('0.5'), unitCode: 'kg' })], mealNeeds: [need([FLOUR, '250', 'g'])] })
    const withoutQuantity = compute({ added: [added(APPLE)] })

    expect(lineOf(withQuantity, FLOUR)).toStrictEqual([{ quantity: 750, status: 'TO_BUY', unitCode: 'g' }])
    expect(withoutQuantity).toStrictEqual([{
      ingredientId: APPLE,
      name: 'Apples',
      added: { quantity: null, unitCode: null },
      aisleCode: 'produce',
      needs: [],
      quantity: null,
      recipeNeeds: [],
      status: 'TO_BUY',
      unitCode: null,
    }])
    expect(compute({ added: [added(APPLE, { status: 'REMOVED' })] })).toStrictEqual([])
  })

  it('should list the needs of a line by date and slot, in its unit', () => {
    expect.assertions(1)

    const items = compute({
      mealNeeds: [
        need([MILK, '1', 'cup'], { mealPlanEntryId: MEAL_2, date: MONDAY.add({ days: 1 }), slot: 'LUNCH' }),
        need([MILK, '300', 'ml'], { slot: 'DINNER' }),
      ],
    })

    expect(items[0]?.needs).toStrictEqual([
      { mealPlanEntryId: MEAL_1, recipeId: PANCAKES, date: '2026-12-21', quantity: 300, recipeTitle: 'Pancakes', slot: 'DINNER', unitCode: 'ml' },
      { mealPlanEntryId: MEAL_2, recipeId: PANCAKES, date: '2026-12-22', quantity: 250, recipeTitle: 'Pancakes', slot: 'LUNCH', unitCode: 'ml' },
    ])
  })

  it('should cover the needs with the stock in date order, and show what is left of each', () => {
    expect.assertions(2)

    const items = compute({
      mealNeeds: [
        need([FLOUR, '250', 'g'], { mealPlanEntryId: MEAL_2, recipeId: CAKE, date: MONDAY.add({ days: 1 }), recipeTitle: 'Cake' }),
        need([FLOUR, '250', 'g']),
      ],
      stock: [batch(FLOUR, ['0.3', 'kg'])],
    })

    expect(lineOf(items, FLOUR)).toStrictEqual([{ quantity: 200, status: 'TO_BUY', unitCode: 'g' }])
    expect(items[0]?.needs.map(({ mealPlanEntryId, quantity }) => {
      return [mealPlanEntryId, quantity]
    })).toStrictEqual([[MEAL_2, 200]])
  })

  it('should cover every need with a batch without quantity, but not with a batch that does not convert, nor a need added by hand', () => {
    expect.assertions(3)

    const items = compute({
      added: [added(FLOUR, { quantity: new Decimal(500), unitCode: 'g' })],
      mealNeeds: [need([EGG, '3', 'piece']), need([APPLE, '300', 'g'])],
      stock: [batch(EGG), batch(APPLE, ['2', 'piece']), batch(FLOUR, ['1', 'kg'])],
    })

    expect(lineOf(items, EGG)).toStrictEqual([])
    expect(lineOf(items, APPLE)).toStrictEqual([{ quantity: 300, status: 'TO_BUY', unitCode: 'g' }])
    expect(lineOf(items, FLOUR)).toStrictEqual([{ quantity: 500, status: 'TO_BUY', unitCode: 'g' }])
  })

  it('should list by name the ingredients left out for the stock or as staples, but not those still on the list', () => {
    expect.assertions(1)

    const { stocked } = computeList({
      mealNeeds: [need([SALT, '5', 'g']), need([EGG, '2', 'piece']), need([FLOUR, '250', 'g'])],
      stock: [batch(EGG, ['6', 'piece']), batch(FLOUR, ['100', 'g'])],
    })

    expect(stocked).toStrictEqual([
      { ingredientId: EGG, name: 'Eggs', aisleCode: 'dairy' },
      { ingredientId: SALT, name: 'Salt', aisleCode: 'spices' },
    ])
  })

  it('should check a need net of the stock, and bring it back for the difference when the stock goes down', () => {
    expect.assertions(2)

    const mealNeeds = [need([FLOUR, '500', 'g'])]
    const coverages = [flourCoverage()]

    expect(lineOf(compute({ coverages, mealNeeds, stock: [batch(FLOUR, ['250', 'g'])] }), FLOUR))
      .toStrictEqual([{ quantity: 250, status: 'CHECKED', unitCode: 'g' }])
    expect(lineOf(compute({ coverages, mealNeeds }), FLOUR)).toStrictEqual([{ quantity: 250, status: 'TO_BUY', unitCode: 'g' }])
  })

  it('should add the needs from recipes to their line, not covered by the stock, and list them by recipe title', () => {
    expect.assertions(2)

    const items = compute({
      recipeNeeds: [recipeNeed([FLOUR, '100', 'g']), recipeNeed([FLOUR, '0.2', 'kg'], { recipeId: CAKE, recipeTitle: 'Cake' })],
      stock: [batch(FLOUR, ['1', 'kg'])],
    })

    expect(lineOf(items, FLOUR)).toStrictEqual([{ quantity: 300, status: 'TO_BUY', unitCode: 'g' }])
    expect(items[0]?.recipeNeeds).toStrictEqual([
      { recipeId: CAKE, quantity: 200, recipeTitle: 'Cake', unitCode: 'g' },
      { recipeId: COOKIES, quantity: 100, recipeTitle: 'Cookies', unitCode: 'g' },
    ])
  })

  it('should put a line of checked needs from recipes in the cart, and leave a removed one out', () => {
    expect.assertions(2)

    const items = compute({ recipeNeeds: [recipeNeed([EGG, '2', 'piece'], { status: 'CHECKED' }), recipeNeed([APPLE, '3', 'piece'], { status: 'REMOVED' })] })

    expect(lineOf(items, EGG)).toStrictEqual([{ quantity: 2, status: 'CHECKED', unitCode: 'piece' }])
    expect(lineOf(items, APPLE)).toStrictEqual([])
  })
})
