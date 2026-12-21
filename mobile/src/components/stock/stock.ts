import { stockLocationOptions } from '@/components/shopping/shopping'

import type { I18n } from '@lingui/core'
import type { Except } from 'type-fest'

import type { Aisle, StockLocation } from '@/components/shopping/shopping'

type PendingStockItem = {
  draft: StockItemDraft;

  /** The location was proposed from the ingredient's aisle. */
  hasProposedLocation: boolean;

  /** Missing for an ingredient created from the typed text. */
  ingredientId?: string;
}

type StockItem = {
  id: string;

  /** Always considered present, never added to the shopping list. */
  isBasic: boolean;
  location: StockLocation;
  name: string;
  expiresOn?: Temporal.PlainDate;

  /** Empty for a basic. */
  quantity?: string;
  unitCode?: string;
}

type StockItemChange = Partial<StockItemDraft>

type StockItemDraft = Except<StockItem, 'id'>

/** A known ingredient that can be added to the stock. */
type StockSuggestion = {
  id: string;
  name: string;
  aisle?: Aisle;
  unitCode?: string;
}

/** Items expiring within this many days show in « À consommer bientôt ». */
const EXPIRING_DAYS = 3

/** Locations that hold items, in the order of stockLocationOptions. */
const groupByLocation = (i18n: I18n, items: StockItem[]) => {
  return stockLocationOptions(i18n)
    .map(({ label, value }) => {
      return { items: items.filter((item) => {
        return item.location === value
      }), label, location: value }
    })
    .filter((group) => {
      return group.items.length > 0
    })
}

const isExpiringSoon = ({ expiresOn, isBasic }: StockItem, today: Temporal.PlainDate) => {
  return !isBasic && expiresOn !== undefined && today.until(expiresOn).days <= EXPIRING_DAYS
}

/** The days a date can be chosen among, from today. */
const upcomingDays = (today: Temporal.PlainDate, count: number) => {
  return Array.from({ length: count }, (_, index) => {
    return today.add({ days: index })
  })
}

export { EXPIRING_DAYS, groupByLocation, isExpiringSoon, upcomingDays }
export type { PendingStockItem, StockItem, StockItemChange, StockItemDraft, StockSuggestion }
