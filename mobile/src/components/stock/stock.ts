import type { Except } from 'type-fest'

/** A storage location as a section of the stock. */
type LocationOption = {
  label: string;
  value: StockLocation;
}

type PendingStockItem = {
  draft: StockItemDraft;

  /** The location was proposed from the ingredient's aisle. */
  hasProposedLocation: boolean;

  /** Missing for an ingredient created from the typed text. */
  ingredientId?: string;
}

type StockItem = {
  id: string;
  ingredientId: string;

  /** Always considered present, never added to the shopping list. */
  isBasic: boolean;
  name: string;
  expiresOn?: Temporal.PlainDate;

  /** Missing for a basic. */
  location?: StockLocation;

  /** Empty for a basic, and for a batch whose quantity is not known. */
  quantity?: string;
  unitCode?: string;
}

type StockItemChange = Partial<StockItemDraft>

type StockItemDraft = Except<StockItem, 'id' | 'ingredientId'>

/** Code of a storage location, from `GET /storage-location-kinds`. */
type StockLocation = string

/** A known ingredient that can be added to the stock. */
type StockSuggestion = {
  id: string;
  name: string;

  /** Where its aisle is usually put away, if it has a usual place. */
  location?: StockLocation;
  unitCode?: string;
}

/** Items expiring within this many days show in « À consommer bientôt ». */
const EXPIRING_DAYS = 3

/** Where a new item goes when its aisle has no usual place. */
const FALLBACK_LOCATION = 'pantry'

/** The fields of `edited` that differ from `original`. */
const changeOf = (original: StockItemDraft, edited: StockItemDraft): StockItemChange => {
  const keys = ['expiresOn', 'isBasic', 'location', 'quantity', 'unitCode'] as const

  return Object.fromEntries(keys.filter((key) => {
    return !isSameValue(original[key], edited[key])
  }).map((key) => {
    return [key, edited[key]]
  }))
}

/** Locations that hold items, in the order of `locations`. */
const groupByLocation = (locations: LocationOption[], items: StockItem[]) => {
  return locations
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

const isSameValue = (first: unknown, second: unknown) => {
  return (first instanceof Temporal.PlainDate && second instanceof Temporal.PlainDate) ? first.equals(second) : first === second
}

/** The days a date can be chosen among, from today. */
const upcomingDays = (today: Temporal.PlainDate, count: number) => {
  return Array.from({ length: count }, (_, index) => {
    return today.add({ days: index })
  })
}

export { changeOf, EXPIRING_DAYS, FALLBACK_LOCATION, groupByLocation, isExpiringSoon, upcomingDays }
export type { LocationOption, PendingStockItem, StockItem, StockItemChange, StockItemDraft, StockLocation, StockSuggestion }
