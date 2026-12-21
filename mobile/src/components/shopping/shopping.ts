import { msg, select } from '@lingui/core/macro'

import { translateOptions } from '@/account/settings'
import { formatQuantity, formatShortWeekday } from '@/utils/formatters'

import type { I18n } from '@lingui/core'

import type { OptionMessages } from '@/account/settings'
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
  unitCode?: string;
}

/** A planned meal that needs the item, in the item's unit. */
type ShoppingUsage = {
  date: Temporal.PlainDate;
  meal: Meal;
  mealPlanEntryId: string;
  quantity: number;
  recipeTitle: string;
}

/** An ingredient of the planned meals that the stock already covers. */
type StockedIngredient = {
  id: string;
  name: string;
}

type StockLocation = 'freezer' | 'fridge' | 'pantry' | 'produce'

const STOCK_LOCATIONS: Array<OptionMessages<StockLocation>> = [
  { label: msg`Frigo`, value: 'fridge' },
  { label: msg`Congélateur`, value: 'freezer' },
  { label: msg`Placard`, value: 'pantry' },
  { label: msg`Fruits et légumes`, value: 'produce' },
]

/** Labeled in the active locale. */
const stockLocationOptions = (i18n: I18n) => {
  return translateOptions(i18n, STOCK_LOCATIONS)
}

const LOCATION_BY_AISLE = new Map<Aisle, StockLocation>([
  ['bakery', 'pantry'],
  ['butcher', 'fridge'],
  ['dairy', 'fridge'],
  ['fishmonger', 'fridge'],
  ['frozen', 'freezer'],
  ['grocery', 'pantry'],
  ['produce', 'produce'],
  ['spices', 'pantry'],
])

/** Where an item from this aisle is usually put away: the pantry for an aisle without a usual place. */
const defaultLocation = (aisle: Aisle) => {
  return LOCATION_BY_AISLE.get(aisle) ?? 'pantry'
}

/** @returns e.g. « 125 g », « 1,5 kg », « 6 » for a unit without abbreviation, empty without quantity */
const formatItemQuantity = (i18n: I18n, { quantity, unitCode }: { quantity?: number; unitCode?: string; }, units: UnitOption[]) => {
  if (quantity === undefined) {
    return ''
  }

  return [formatQuantity(i18n, quantity), units.find((unit) => {
    return unit.code === unitCode
  })?.abbreviation].filter(Boolean).join(' ')
}

/** @returns e.g. « Pour : Salade de tomates, Ratatouille », or « Ajouté à la main » */
const formatItemSource = (i18n: I18n, { usages }: ShoppingItem) => {
  if (usages.length === 0) {
    return i18n._(msg`Ajouté à la main`)
  }

  const recipes = [...new Set(usages.map((usage) => {
    return usage.recipeTitle
  }))].join(', ')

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

/** Aisles that hold items, in the order of the items; an aisle missing from `aisles` is labeled by its code. */
const groupByAisle = (aisles: AisleOption[], items: ShoppingItem[]) => {
  const groups = new Map<Aisle, ShoppingItem[]>()

  for (const item of items) {
    groups.set(item.aisle, [...(groups.get(item.aisle) ?? []), item])
  }

  return groups.entries()
    .map(([aisle, group]) => {
      return { aisle, items: group, label: aisles.find(({ value }) => {
        return value === aisle
      })?.label ?? aisle }
    })
    .toArray()
}

export { defaultLocation, formatItemQuantity, formatItemSource, formatStockSummary, formatUsage, groupByAisle, stockLocationOptions }
export type { Aisle, AisleOption, ShoppingItem, ShoppingUsage, StockedIngredient, StockLocation }
