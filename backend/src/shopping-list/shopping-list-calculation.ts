import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'

import type { MealSlot } from '../meal-plan/meal-plan-schema.ts'
import { converterFor } from '../units/unit-conversion.ts'
import type { Converter, Unit } from '../units/unit-conversion.ts'

import type BigNumber from 'bignumber.js'

type AddedNeed = { ingredientId: string; quantity: BigNumber | null; status: ShoppingStatus; unitCode: string | null; }

// How the user last checked or removed the need of a meal, with the quantity it then had.
type Coverage = { ingredientId: string; mealPlanEntryId: string; quantity: BigNumber; status: ShoppingStatus; unitCode: string; }

type IngredientInfo = {
  aisleCode: string;
  aisleRank: number;
  name: string;
  // Never bought for planned meals.
  staple: boolean;
  // The user's default unit, else the ingredient's.
  unitCode: string;
}

type Line = { added: AddedNeed | undefined; ingredientId: string; needs: LineNeed[]; recipeNeeds: LineRecipeNeed[]; unitCode: string; }

// A meal need in the unit of its line, with what is left to buy.
type LineNeed = { need: MealNeed; quantity: BigNumber; remaining: BigNumber; status: ShoppingStatus; }

// A meal need in `unitCode`, net of the stock, and how the user last checked or removed it.
type LineNeedInput = { coverage: Coverage | undefined; need: MealNeed; quantity: BigNumber; unitCode: string; }

// A need added from a recipe, in the unit of its line.
type LineRecipeNeed = { need: RecipeNeed; quantity: BigNumber; }

// A line of a recipe planned for a meal, before scaling to the meal's servings.
type MealNeed = {
  date: Temporal.PlainDate;
  ingredientId: string;
  mealPlanEntryId: string;
  mealServings: number;
  quantity: BigNumber;
  recipeId: string;
  recipeServings: number;
  recipeTitle: string;
  slot: MealSlot;
  unitCode: string;
}

// What a recipe missed of an ingredient, added from the recipe: the stock never covers it.
type RecipeNeed = { ingredientId: string; quantity: BigNumber; recipeId: string; recipeTitle: string; status: ShoppingStatus; unitCode: string; }

type ShoppingInput = {
  added: AddedNeed[];
  coverages: Coverage[];
  // Grams per unit of an ingredient, keyed by `${ingredientId}:${unitCode}`.
  gramsPerUnit: Map<string, BigNumber>;
  ingredients: Map<string, IngredientInfo>;
  mealNeeds: MealNeed[];
  recipeNeeds: RecipeNeed[];
  stock: StockBatch[];
  units: Map<string, Unit>;
}

type ShoppingListItem = {
  added: { quantity: number | null; unitCode: string | null; } | null;
  aisleCode: string;
  ingredientId: string;
  name: string;
  needs: ShoppingListNeed[];
  quantity: number | null;
  recipeNeeds: ShoppingListRecipeNeed[];
  status: 'CHECKED' | 'TO_BUY';
  unitCode: string | null;
}

type ShoppingListNeed = {
  date: string;
  mealPlanEntryId: string;
  quantity: number;
  recipeId: string;
  recipeTitle: string;
  slot: MealSlot;
  unitCode: string;
}

type ShoppingListRecipeNeed = { quantity: number; recipeId: string; recipeTitle: string; unitCode: string; }

type ShoppingStatus = 'CHECKED' | 'PENDING' | 'REMOVED'

// A batch of the stock; one without quantity covers every need of its ingredient.
type StockBatch = { ingredientId: string; quantity: BigNumber | null; unitCode: string | null; }

// An ingredient the planned meals need that is left out of the list: its stock covers them, or it is a staple.
type StockedIngredient = { aisleCode: string; ingredientId: string; name: string; }

type StockTaker = (ingredientId: string, quantity: BigNumber, unitCode: string) => BigNumber

const SHOWN_DECIMALS = 2

const SLOT_ORDER: { [Slot in MealSlot]: number } = { DINNER: 1, LUNCH: 0 }

const collator = new Intl.Collator('und')

// On the line of the ingredient's unit when its quantity converts to it, or has none.
const addAddedNeeds = (input: ShoppingInput, lines: Map<string, Line>) => {
  for (const added of input.added) {
    const ingredient = input.ingredients.get(added.ingredientId)
    const hasQuantity = added.quantity !== null && added.unitCode !== null
    const converted = (ingredient === undefined || added.quantity === null || added.unitCode === null)
      ? undefined
      : converterFor(input, added.ingredientId)(added.quantity, added.unitCode, ingredient.unitCode)
    const unitCode = (converted === undefined ? added.unitCode : null) ?? ingredient?.unitCode

    if (ingredient !== undefined && unitCode !== undefined && added.status !== 'REMOVED') {
      lineOf(lines, added.ingredientId, unitCode).added = { ...added, quantity: converted ?? added.quantity, unitCode: hasQuantity ? unitCode : null }
    }
  }
}

// Net of the stock, which covers the meals in date order. `covered` gets the ingredients of needs it covers, and staples.
const addMealNeeds = (input: ShoppingInput, lines: Map<string, Line>, covered: Set<string>) => {
  const coverages = new Map(input.coverages.map((coverage) => {
    return [`${coverage.ingredientId}:${coverage.mealPlanEntryId}`, coverage]
  }))
  const takeFromStock = stockTaker(input)

  for (const need of input.mealNeeds.toSorted(byMealDate)) {
    const ingredient = input.ingredients.get(need.ingredientId)
    const { needed, quantity, unitCode } = netOfStock(input, takeFromStock, { ingredient, need })
    const isCovered = ingredient?.staple === true || (quantity.isZero() && !needed.isZero())

    if (isCovered) {
      covered.add(need.ingredientId)
    }

    if (!isCovered && ingredient !== undefined) {
      lineOf(lines, need.ingredientId, unitCode).needs.push(toLineNeed(converterFor(input, need.ingredientId), {
        coverage: coverages.get(`${need.ingredientId}:${need.mealPlanEntryId}`),
        need,
        quantity,
        unitCode,
      }))
    }
  }
}

// On the line of the ingredient's unit when its quantity converts to it, else on the line of its own unit.
const addRecipeNeeds = (input: ShoppingInput, lines: Map<string, Line>) => {
  for (const need of input.recipeNeeds) {
    const ingredient = input.ingredients.get(need.ingredientId)
    const converted = ingredient === undefined ? undefined : converterFor(input, need.ingredientId)(need.quantity, need.unitCode, ingredient.unitCode)

    if (ingredient !== undefined && need.status !== 'REMOVED') {
      lineOf(lines, need.ingredientId, converted === undefined ? need.unitCode : ingredient.unitCode).recipeNeeds.push({ need, quantity: converted ?? need.quantity })
    }
  }
}

const byMealDate = (first: MealNeed, second: MealNeed) => {
  return Temporal.PlainDate.compare(first.date, second.date) || (SLOT_ORDER[first.slot] - SLOT_ORDER[second.slot])
}

/*
 * The shopping list of the planned meals and the needs added by hand or from recipes: one line per ingredient, in the
 * user's unit for it, plus one per unit that does not convert to it.
 * A line is to buy while one of its needs is neither checked nor removed, or has grown since; it is in the cart once all
 * its needs left are checked. Lines by aisle rank, then name.
 */
const computeShoppingList = (input: ShoppingInput): { items: ShoppingListItem[]; stocked: StockedIngredient[]; } => {
  const lines = new Map<string, Line>()
  const covered = new Set<string>()

  addMealNeeds(input, lines, covered)
  addAddedNeeds(input, lines)
  addRecipeNeeds(input, lines)

  const items = lines.values()
    .toArray()
    .flatMap((line) => {
      const ingredient = input.ingredients.get(line.ingredientId)
      const item = ingredient === undefined ? undefined : toItem(input, line, ingredient)

      return (item === undefined || ingredient === undefined) ? [] : { aisleRank: ingredient.aisleRank, item }
    })
    .toSorted((first, second) => {
      return (first.aisleRank - second.aisleRank)
        || collator.compare(first.item.name, second.item.name)
        || collator.compare(first.item.unitCode ?? '', second.item.unitCode ?? '')
    })
    .map(({ item }) => {
      return item
    })
  const listed = new Set(items.map(({ ingredientId }) => {
    return ingredientId
  }))

  return { items, stocked: toStocked(input, covered.difference(listed)) }
}

const lineOf = (lines: Map<string, Line>, ingredientId: string, unitCode: string) => {
  const key = `${ingredientId}:${unitCode}`
  const line = lines.get(key) ?? { ingredientId, added: undefined, needs: [], recipeNeeds: [], unitCode }

  lines.set(key, line)

  return line
}

// To buy: what is left of the needs to buy. In the cart: the needs checked.
const lineQuantities = (line: Line, kept: LineNeed[], isToBuy: boolean) => {
  const needQuantities = kept.flatMap(({ quantity, remaining }) => {
    if (!isToBuy) {
      return [quantity]
    }

    return remaining.isGreaterThan(0) ? [remaining] : []
  })
  const addedQuantity = line.added?.quantity ?? undefined
  const isAddedCounted = addedQuantity !== undefined && (!isToBuy || line.added?.status === 'PENDING')
  const recipeQuantities = line.recipeNeeds.flatMap(({ need, quantity }) => {
    return (!isToBuy || need.status === 'PENDING') ? [quantity] : []
  })

  return [...needQuantities, ...(isAddedCounted ? [addedQuantity] : []), ...recipeQuantities]
}

// The need in the ingredient's unit, or in the recipe's unit when it does not convert, and what the stock leaves of it.
const netOfStock = (input: ShoppingInput, takeFromStock: StockTaker, { ingredient, need }: { ingredient: IngredientInfo | undefined; need: MealNeed; }) => {
  const convert = converterFor(input, need.ingredientId)
  const scaled = need.quantity.times(need.mealServings).div(need.recipeServings)
  const inIngredientUnit = ingredient === undefined ? undefined : convert(scaled, need.unitCode, ingredient.unitCode)
  const unitCode = (inIngredientUnit === undefined ? undefined : ingredient?.unitCode) ?? need.unitCode
  const needed = inIngredientUnit ?? scaled

  return { needed, quantity: takeFromStock(need.ingredientId, needed, unitCode), unitCode }
}

// Rounded up, so that buying what is shown covers the need: to the unit for a count, to the hundredth otherwise.
const shownQuantity = (input: ShoppingInput, quantity: BigNumber, unitCode: string) => {
  const rounded = input.units.get(unitCode)?.dimension === 'COUNT'
    ? quantity.integerValue(Decimal.ROUND_CEIL)
    : quantity.decimalPlaces(SHOWN_DECIMALS, Decimal.ROUND_CEIL)

  return rounded.toNumber()
}

// Takes from the stock left of an ingredient what it covers of `quantity`, and returns what is left to cover.
const stockTaker = (input: ShoppingInput): StockTaker => {
  const left = Map.groupBy(input.stock, ({ ingredientId }) => {
    return ingredientId
  })

  return (ingredientId, quantity, unitCode) => {
    const convert = converterFor(input, ingredientId)
    let wanted = quantity

    left.set(ingredientId, (left.get(ingredientId) ?? []).map((batch) => {
      const { kept, taken } = takeFromBatch(convert, batch, { unitCode, wanted })

      wanted = wanted.minus(taken)

      return kept
    }))

    return wanted
  }
}

const sum = (quantities: BigNumber[]) => {
  return quantities.reduce((total, quantity) => {
    return total.plus(quantity)
  }, new Decimal(0))
}

/*
 * What a batch covers of `wanted`, in `unitCode`, and what it keeps: all of it for a batch without quantity, nothing
 * when its quantity does not convert.
 */
const takeFromBatch = (convert: Converter, batch: StockBatch, { unitCode, wanted }: { unitCode: string; wanted: BigNumber; }) => {
  if (batch.quantity === null || batch.unitCode === null) {
    return { kept: batch, taken: wanted }
  }

  const available = convert(batch.quantity, batch.unitCode, unitCode)
  const taken = available === undefined ? new Decimal(0) : Decimal.min(available, wanted)

  return { kept: { ...batch, quantity: batch.quantity.minus(convert(taken, unitCode, batch.unitCode) ?? 0) }, taken }
}

const toItem = (input: ShoppingInput, line: Line, ingredient: IngredientInfo): ShoppingListItem | undefined => {
  const kept = line.needs.filter(({ remaining, status }) => {
    return status !== 'REMOVED' || remaining.isGreaterThan(0)
  })
  const isToBuy = line.added?.status === 'PENDING' || line.recipeNeeds.some(({ need }) => {
    return need.status === 'PENDING'
  }) || kept.some(({ remaining }) => {
    return remaining.isGreaterThan(0)
  })
  const quantities = lineQuantities(line, kept, isToBuy)
  const { added } = line

  if (added === undefined && kept.length === 0 && line.recipeNeeds.length === 0) {
    return undefined
  }

  return {
    ingredientId: line.ingredientId,
    name: ingredient.name,
    added: added === undefined
      ? null
      : { quantity: added.quantity === null ? null : shownQuantity(input, added.quantity, line.unitCode), unitCode: added.unitCode },
    aisleCode: ingredient.aisleCode,
    needs: toShoppingListNeeds(input, line, kept),
    quantity: quantities.length === 0 ? null : shownQuantity(input, sum(quantities), line.unitCode),
    recipeNeeds: toShoppingListRecipeNeeds(input, line),
    status: isToBuy ? 'TO_BUY' : 'CHECKED',
    unitCode: quantities.length === 0 ? null : line.unitCode,
  }
}

const toLineNeed = (convert: Converter, { coverage, need, quantity, unitCode }: LineNeedInput): LineNeed => {
  const isCovering = coverage !== undefined && coverage.status !== 'PENDING'
  const covered = isCovering ? convert(coverage.quantity, coverage.unitCode, unitCode) : undefined

  return (covered === undefined || coverage === undefined)
    ? { need, quantity, remaining: quantity, status: 'PENDING' }
    : { need, quantity, remaining: Decimal.max(quantity.minus(covered), 0), status: coverage.status }
}

const toShoppingListNeeds = (input: ShoppingInput, line: Line, needs: LineNeed[]): ShoppingListNeed[] => {
  return needs
    .map(({ need, quantity }) => {
      return {
        mealPlanEntryId: need.mealPlanEntryId,
        recipeId: need.recipeId,
        date: need.date.toString(),
        quantity: shownQuantity(input, quantity, line.unitCode),
        recipeTitle: need.recipeTitle,
        slot: need.slot,
        unitCode: line.unitCode,
      }
    })
    .toSorted((first, second) => {
      return Temporal.PlainDate.compare(first.date, second.date)
        || (SLOT_ORDER[first.slot] - SLOT_ORDER[second.slot])
        || collator.compare(first.recipeTitle, second.recipeTitle)
    })
}

// By recipe title.
const toShoppingListRecipeNeeds = (input: ShoppingInput, line: Line): ShoppingListRecipeNeed[] => {
  return line.recipeNeeds
    .map(({ need, quantity }) => {
      return { recipeId: need.recipeId, quantity: shownQuantity(input, quantity, line.unitCode), recipeTitle: need.recipeTitle, unitCode: line.unitCode }
    })
    .toSorted((first, second) => {
      return collator.compare(first.recipeTitle, second.recipeTitle)
    })
}

// By name.
const toStocked = (input: ShoppingInput, ingredientIds: Set<string>): StockedIngredient[] => {
  return ingredientIds.values()
    .toArray()
    .flatMap((ingredientId) => {
      const ingredient = input.ingredients.get(ingredientId)

      return ingredient === undefined ? [] : { ingredientId, name: ingredient.name, aisleCode: ingredient.aisleCode }
    })
    .toSorted((first, second) => {
      return collator.compare(first.name, second.name)
    })
}

export { computeShoppingList }
export type {
  AddedNeed,
  Coverage,
  IngredientInfo,
  MealNeed,
  RecipeNeed,
  ShoppingInput,
  ShoppingListItem,
  ShoppingListNeed,
  ShoppingListRecipeNeed,
  ShoppingStatus,
  StockBatch,
  StockedIngredient,
}

