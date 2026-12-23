import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'

import { converterFor } from '../units/unit-conversion.ts'
import type { ConversionTables, Converter } from '../units/unit-conversion.ts'

import type BigNumber from 'bignumber.js'

// Taken from a batch, in its unit, negative.
type Adjustment = { quantity: BigNumber; stockItemId: string; unitCode: string; }

// What is left of a batch; `null` quantity and unit when not known.
type Batch = { id: string; ingredientId: string; quantity: BigNumber | null; unitCode: string | null; }

type Consumed = { ingredientId: string; quantity: BigNumber; unitCode: string; }

// What a batch of known quantity holds in another unit.
type Holding = { batch: { id: string; quantity: BigNumber; unitCode: string; }; held: BigNumber; }

// `isStaple`: never bought.
type RecipeLine = { ingredientId: string; isStaple: boolean; name: string; quantity: BigNumber; unitCode: string; }

type RecipeStockInput = {
  // In the order they are taken from.
  batches: Batch[];
  lines: RecipeLine[];
  // Ingredients on the shopping list by hand or from a recipe, to buy or in the cart.
  listed: Set<string>;
  recipeServings: number;
  servings: number;
}

// Those of `stock_adjustment.quantity`.
const ADJUSTMENT_DECIMALS = 3
const SHOWN_DECIMALS = 2

const batchesByIngredient = (batches: Batch[]) => {
  return Map.groupBy(batches, ({ ingredientId }) => {
    return ingredientId
  })
}

// A batch without quantity, or whose unit does not convert, holds nothing.
const holdings = (convert: Converter, batches: Batch[], unitCode: string): Holding[] => {
  return batches.flatMap(({ id, quantity, unitCode: batchUnitCode }) => {
    if (quantity === null || batchUnitCode === null) {
      return []
    }

    const held = convert(quantity, batchUnitCode, unitCode)

    return held === undefined ? [] : { batch: { id, quantity, unitCode: batchUnitCode }, held }
  })
}

const rounded = (quantity: BigNumber) => {
  return quantity.decimalPlaces(SHOWN_DECIMALS, Decimal.ROUND_HALF_UP).toNumber()
}

// Takes `wanted` from the holdings in their order, each up to what it holds.
const takeFromHoldings = (held: Holding[], wanted: BigNumber) => {
  return held.reduce<{ adjustments: Adjustment[]; wanted: BigNumber; }>((state, { batch, held: batchHeld }) => {
    const taken = Decimal.min(state.wanted, batchHeld)
    // Units convert in proportion: no conversion back is needed.
    const quantity = batch.quantity.times(taken).div(batchHeld)
      .decimalPlaces(ADJUSTMENT_DECIMALS, Decimal.ROUND_HALF_UP)
    const adjustment = { stockItemId: batch.id, quantity: quantity.negated(), unitCode: batch.unitCode }

    return { adjustments: quantity.isZero() ? state.adjustments : [...state.adjustments, adjustment], wanted: state.wanted.minus(taken) }
  }, { adjustments: [], wanted })
    .adjustments
}

// What each consumed ingredient takes from the batches of its ingredient, in their order.
const toAdjustments = (tables: ConversionTables, { batches, consumed }: { batches: Batch[]; consumed: Consumed[]; }) => {
  const byIngredient = batchesByIngredient(batches)

  return consumed.flatMap(({ ingredientId, quantity, unitCode }) => {
    return takeFromHoldings(holdings(converterFor(tables, ingredientId), byIngredient.get(ingredientId) ?? [], unitCode), quantity)
  })
}

/*
 * The recipe lines for `servings`, with what the stock holds of each, what finishing the recipe takes, and what it
 * misses, rounded up. A staple misses nothing, nor an ingredient with a batch without quantity.
 */
const toRecipeStock = (tables: ConversionTables, { batches, lines, listed, recipeServings, servings }: RecipeStockInput) => {
  const byIngredient = batchesByIngredient(batches)

  return lines.map(({ ingredientId, name, isStaple, quantity, unitCode }) => {
    const ingredientBatches = byIngredient.get(ingredientId) ?? []
    const held = holdings(converterFor(tables, ingredientId), ingredientBatches, unitCode)
    const needed = quantity.times(servings).div(recipeServings)
    const inStock = Decimal.sum(0, ...held.map((holding) => {
      return holding.held
    }))
    const isCovered = isStaple || ingredientBatches.some((batch) => {
      return batch.quantity === null
    })
    const missing = isCovered ? new Decimal(0) : Decimal.max(needed.minus(inStock), 0)

    return {
      ingredientId,
      name,
      inShoppingList: listed.has(ingredientId),
      inStock: rounded(inStock),
      isStaple,
      missing: missing.decimalPlaces(SHOWN_DECIMALS, Decimal.ROUND_CEIL).toNumber(),
      needed: rounded(needed),
      take: rounded(Decimal.min(needed, inStock)),
      unitCode,
    }
  })
}

export { toAdjustments, toRecipeStock }
export type { Adjustment, Batch }
