import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'

import type { MealSlot } from '../meal-plan/meal-plan-schema.ts'

import type BigNumber from 'bignumber.js'

type AddedNeed = { ingredientId: string; quantity: BigNumber | null; status: ShoppingStatus; unitCode: string | null; }

// `undefined` when the units measure different things and the ingredient gives no weight for one of them.
type Converter = (quantity: BigNumber, from: string, to: string) => BigNumber | undefined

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

type Line = { added: AddedNeed | undefined; ingredientId: string; needs: LineNeed[]; unitCode: string; }

// A meal need in the unit of its line, with what is left to buy.
type LineNeed = { need: MealNeed; quantity: BigNumber; remaining: BigNumber; status: ShoppingStatus; }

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

type ShoppingInput = {
  added: AddedNeed[];
  coverages: Coverage[];
  // Grams per unit of an ingredient, keyed by `${ingredientId}:${unitCode}`.
  gramsPerUnit: Map<string, BigNumber>;
  ingredients: Map<string, IngredientInfo>;
  mealNeeds: MealNeed[];
  units: Map<string, Unit>;
}

type ShoppingListItem = {
  added: { quantity: number | null; unitCode: string | null; } | null;
  aisleCode: string;
  ingredientId: string;
  name: string;
  needs: ShoppingListNeed[];
  quantity: number | null;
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

type ShoppingStatus = 'CHECKED' | 'PENDING' | 'REMOVED'

type Unit = { dimension: 'COUNT' | 'MASS' | 'VOLUME'; toBase: BigNumber | null; }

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

// In the ingredient's unit, or in the recipe's unit when it does not convert.
const addMealNeeds = (input: ShoppingInput, lines: Map<string, Line>) => {
  const coverages = new Map(input.coverages.map((coverage) => {
    return [`${coverage.ingredientId}:${coverage.mealPlanEntryId}`, coverage]
  }))

  for (const need of input.mealNeeds) {
    const ingredient = input.ingredients.get(need.ingredientId)
    const convert = converterFor(input, need.ingredientId)
    const coverage = coverages.get(`${need.ingredientId}:${need.mealPlanEntryId}`)
    const inIngredientUnit = ingredient === undefined ? undefined : toLineNeed(convert, { coverage, need, unitCode: ingredient.unitCode })
    const lineNeed = inIngredientUnit ?? toLineNeed(convert, { coverage, need, unitCode: need.unitCode })

    if (lineNeed !== undefined && ingredient !== undefined && !ingredient.staple) {
      lineOf(lines, need.ingredientId, inIngredientUnit === undefined ? need.unitCode : ingredient.unitCode).needs.push(lineNeed)
    }
  }
}

/*
 * The shopping list of the planned meals and the needs added by hand: one line per ingredient, in the user's unit for
 * it, plus one per unit that does not convert to it.
 * A line is to buy while one of its needs is neither checked nor removed, or has grown since; it is in the cart once all
 * its needs left are checked. Lines by aisle rank, then name.
 */
const computeShoppingList = (input: ShoppingInput) => {
  const lines = new Map<string, Line>()

  addMealNeeds(input, lines)
  addAddedNeeds(input, lines)

  return lines.values()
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
}

const converterFor = (input: ShoppingInput, ingredientId: string): Converter => {
  const gramsOf = (unitCode: string) => {
    const unit = input.units.get(unitCode)

    return input.gramsPerUnit.get(`${ingredientId}:${unitCode}`) ?? (unit?.dimension === 'MASS' ? unit.toBase : null)
  }

  return (quantity, from, to) => {
    const source = input.units.get(from)
    const target = input.units.get(to)
    const sourceGrams = gramsOf(from)
    const targetGrams = gramsOf(to)

    if (from === to) {
      return quantity
    }

    if (source?.dimension === target?.dimension && source?.toBase && target?.toBase) {
      return quantity.times(source.toBase).div(target.toBase)
    }

    return (sourceGrams && targetGrams) ? quantity.times(sourceGrams).div(targetGrams) : undefined
  }
}

const lineOf = (lines: Map<string, Line>, ingredientId: string, unitCode: string) => {
  const key = `${ingredientId}:${unitCode}`
  const line = lines.get(key) ?? { ingredientId, added: undefined, needs: [], unitCode }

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

  return isAddedCounted ? [...needQuantities, addedQuantity] : needQuantities
}

// Rounded up, so that buying what is shown covers the need: to the unit for a count, to the hundredth otherwise.
const shownQuantity = (input: ShoppingInput, quantity: BigNumber, unitCode: string) => {
  const rounded = input.units.get(unitCode)?.dimension === 'COUNT'
    ? quantity.integerValue(Decimal.ROUND_CEIL)
    : quantity.decimalPlaces(SHOWN_DECIMALS, Decimal.ROUND_CEIL)

  return rounded.toNumber()
}

const sum = (quantities: BigNumber[]) => {
  return quantities.reduce((total, quantity) => {
    return total.plus(quantity)
  }, new Decimal(0))
}

const toItem = (input: ShoppingInput, line: Line, ingredient: IngredientInfo): ShoppingListItem | undefined => {
  const kept = line.needs.filter(({ remaining, status }) => {
    return status !== 'REMOVED' || remaining.isGreaterThan(0)
  })
  const isToBuy = line.added?.status === 'PENDING' || kept.some(({ remaining }) => {
    return remaining.isGreaterThan(0)
  })
  const quantities = lineQuantities(line, kept, isToBuy)
  const { added } = line

  if (added === undefined && kept.length === 0) {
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
    status: isToBuy ? 'TO_BUY' : 'CHECKED',
    unitCode: quantities.length === 0 ? null : line.unitCode,
  }
}

const toLineNeed = (convert: Converter, { coverage, need, unitCode }: { coverage: Coverage | undefined; need: MealNeed; unitCode: string; }): LineNeed | undefined => {
  const quantity = convert(need.quantity.times(need.mealServings).div(need.recipeServings), need.unitCode, unitCode)

  if (quantity === undefined) {
    return undefined
  }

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

export { computeShoppingList }
export type { AddedNeed, Coverage, IngredientInfo, MealNeed, ShoppingInput, ShoppingListItem, ShoppingListNeed, ShoppingStatus, Unit }
