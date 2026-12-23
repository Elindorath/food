import { msg, select } from '@lingui/core/macro'

import { formatAmount } from '@/components/recipe/shown-quantity'
import { formatShortWeekday } from '@/utils/formatters'

import type { I18n } from '@lingui/core'

import type { Meal } from '@/components/planning/planning'
import type { UnitOption } from '@/components/recipe/recipe-form'

/** Code of an aisle, from `GET /aisle-kinds`. */
type Aisle = string

/** An aisle as a section of the list. */
type AisleOption = {
  label: string;
  value: Aisle;
}

/** One per ingredient and unit: a quantity that does not convert to the ingredient's unit has its own item. */
type ShoppingItem = {
  aisle: Aisle;
  checked: boolean;

  /** `{ingredientId}:{unitCode}`. */
  id: string;
  ingredientId: string;
  name: string;

  /** The meals that need the item; empty for an item added by hand only. */
  usages: ShoppingUsage[];

  /** The part added by hand, with or without its quantity. */
  added?: { quantity?: number; unitCode?: string; };
  quantity?: number;

  /** The parts added from recipes, by recipe title. */
  recipeNeeds?: ShoppingRecipeNeed[];
  unitCode?: string;
}

/** What a recipe missed of the item, added from the recipe, in the item's unit. */
type ShoppingRecipeNeed = {
  quantity: number;
  recipeId: string;
  recipeTitle: string;
}

/** A planned meal that needs the item, in the item's unit. */
type ShoppingUsage = {
  date: Temporal.PlainDate;
  meal: Meal;
  mealPlanEntryId: string;
  quantity: number;
  recipeTitle: string;
}

/** An ingredient of the planned meals left out of the list: the stock covers it, or it is a basic. */
type StockedIngredient = {
  aisle: Aisle;
  id: string;
  name: string;
}

/** @returns e.g. « 125 g », « 1,5 kg », « 6 » for a unit without abbreviation, empty without quantity; converted, rounded up to buy enough */
const formatItemQuantity = (i18n: I18n, { quantity, unitCode = '' }: { quantity?: number; unitCode?: string; }, units: UnitOption[]) => {
  return quantity === undefined ? '' : formatAmount(i18n, { quantity, unitCode }, { rounding: 'up', units })
}

/** @returns e.g. « Pour : Salade de tomates, Ratatouille », or « Ajouté à la main » */
const formatItemSource = (i18n: I18n, { recipeNeeds = [], usages }: ShoppingItem) => {
  const titles = [...usages, ...recipeNeeds].map(({ recipeTitle }) => {
    return recipeTitle
  })

  if (titles.length === 0) {
    return i18n._(msg`Ajouté à la main`)
  }

  const recipes = [...new Set(titles)].join(', ')

  return i18n._(msg`Pour : ${recipes}`)
}

/** @returns e.g. « Huile d'olive, sel, poivre » */
const formatStockSummary = (ingredients: StockedIngredient[]) => {
  return ingredients
    .map(({ name }, index) => {
      return index === 0 ? name : name.charAt(0).toLowerCase() + name.slice(1)
    })
    .join(', ')
}

/** @returns e.g. « Salade de tomates · mer. 11, midi » */
const formatUsage = (i18n: I18n, { date, meal, recipeTitle }: ShoppingUsage) => {
  const day = formatShortWeekday(i18n, date)

  return i18n._(msg`${recipeTitle} · ${day}, ${select(meal, { dinner: 'soir', lunch: 'midi', other: '' })}`)
}

/** Aisles that hold items, in the order of `aisles`; one missing from `aisles` comes last, labeled by its code. */
const groupByAisle = (aisles: AisleOption[], items: ShoppingItem[]) => {
  const groups = new Map<Aisle, ShoppingItem[]>()

  for (const item of items) {
    groups.set(item.aisle, [...(groups.get(item.aisle) ?? []), item])
  }

  const known = aisles.filter(({ value }) => {
    return groups.has(value)
  })
  const unknown = groups.keys().filter((aisle) => {
    return known.every(({ value }) => {
      return value !== aisle
    })
  }).map((aisle) => {
    return { label: aisle, value: aisle }
  }).toArray()

  return [...known, ...unknown].map(({ label, value }) => {
    return { aisle: value, items: groups.get(value) ?? [], label }
  })
}

export { formatItemQuantity, formatItemSource, formatStockSummary, formatUsage, groupByAisle }
export type { Aisle, AisleOption, ShoppingItem, ShoppingRecipeNeed, ShoppingUsage, StockedIngredient }
