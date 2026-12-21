import { msg, select } from '@lingui/core/macro'

import { translateOptions } from '@/account/settings'
import { formatShortWeekday } from '@/utils/formatters'

import type { I18n } from '@lingui/core'

import type { OptionMessages } from '@/account/settings'
import type { Meal } from '@/components/planning/planning'
import type { UnitOption } from '@/components/recipe/recipe-form'

type Aisle = 'bakery' | 'butcher' | 'dairy' | 'drinks' | 'fishmonger' | 'frozen' | 'grocery' | 'other' | 'produce'

type ShoppingItem = {
  aisle: Aisle;
  checked: boolean;
  id: string;
  name: string;

  /** Empty for an item added by hand. */
  usages: ShoppingUsage[];
  quantity?: string;
  unitCode?: string;
}

/** A planned meal that needs the item. */
type ShoppingUsage = {
  date: Temporal.PlainDate;
  meal: Meal;
  quantity: string;
  recipeTitle: string;
}

/** An ingredient of the planned meals that the stock already covers. */
type StockedIngredient = {
  id: string;
  name: string;
}

type StockLocation = 'freezer' | 'fridge' | 'pantry' | 'produce'

const AISLES: Array<OptionMessages<Aisle>> = [
  { label: msg`Fruits et légumes`, value: 'produce' },
  { label: msg`Crèmerie`, value: 'dairy' },
  { label: msg`Boucherie`, value: 'butcher' },
  { label: msg`Poissonnerie`, value: 'fishmonger' },
  { label: msg`Boulangerie`, value: 'bakery' },
  { label: msg`Épicerie`, value: 'grocery' },
  { label: msg`Surgelés`, value: 'frozen' },
  { label: msg`Boissons`, value: 'drinks' },
  { label: msg`Autres`, value: 'other' },
]

const STOCK_LOCATIONS: Array<OptionMessages<StockLocation>> = [
  { label: msg`Frigo`, value: 'fridge' },
  { label: msg`Congélateur`, value: 'freezer' },
  { label: msg`Placard`, value: 'pantry' },
  { label: msg`Fruits et légumes`, value: 'produce' },
]

/** In the order of the sections, labeled in the active locale. */
const aisleOptions = (i18n: I18n) => {
  return translateOptions(i18n, AISLES)
}

/** Labeled in the active locale. */
const stockLocationOptions = (i18n: I18n) => {
  return translateOptions(i18n, STOCK_LOCATIONS)
}

const LOCATION_BY_AISLE: { [Key in Aisle]: StockLocation } = {
  bakery: 'pantry',
  butcher: 'fridge',
  dairy: 'fridge',
  drinks: 'pantry',
  fishmonger: 'fridge',
  frozen: 'freezer',
  grocery: 'pantry',
  other: 'pantry',
  produce: 'produce',
}

/** Where an item from this aisle is usually put away. */
const defaultLocation = (aisle: Aisle) => {
  return LOCATION_BY_AISLE[aisle]
}

/** @returns e.g. « 125 g », « 6 » for a unit without abbreviation */
const formatItemQuantity = (quantity: string | undefined, unitCode: string | undefined, units: UnitOption[]) => {
  return [quantity, units.find((unit) => {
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

/** Aisles that hold items, in the order of the sections. */
const groupByAisle = (i18n: I18n, items: ShoppingItem[]) => {
  return aisleOptions(i18n)
    .map(({ label, value }) => {
      return { aisle: value, items: items.filter((item) => {
        return item.aisle === value
      }), label }
    })
    .filter((group) => {
      return group.items.length > 0
    })
}

export { aisleOptions, defaultLocation, formatItemQuantity, formatItemSource, formatStockSummary, formatUsage, groupByAisle, stockLocationOptions }
export type { Aisle, ShoppingItem, ShoppingUsage, StockedIngredient, StockLocation }
