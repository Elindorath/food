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
  ingredientId: string;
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

/** An ingredient of the batches, with its batches and their earliest date. */
type StockIngredient = {
  batches: StockItem[];

  /** Earliest date of the batches to use soon; undefined when none is. */
  expiringOn: Temporal.PlainDate | undefined;

  ingredientId: string;
  name: string;
}

/** The fields of `edited` that differ from `original`; a quantity and its unit go together, as either alone may be read in another unit. */
const changeOf = (original: StockItemDraft, edited: StockItemDraft): StockItemChange => {
  const keys = ['expiresOn', 'isBasic', 'location', 'quantity', 'unitCode'] as const

  const isCountChanged = original.quantity !== edited.quantity || original.unitCode !== edited.unitCode

  return Object.fromEntries(keys.filter((key) => {
    return (key === 'quantity' || key === 'unitCode') ? isCountChanged : !isSameValue(original[key], edited[key])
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

/** The ingredients of the batches, once each: those to use soon first, by date, then the others by name. Basics are left out. */
const toStockIngredients = (items: StockItem[], today: Temporal.PlainDate): StockIngredient[] => {
  const byIngredient = new Map<string, StockItem[]>()

  for (const item of items) {
    if (!item.isBasic) {
      byIngredient.set(item.ingredientId, [...(byIngredient.get(item.ingredientId) ?? []), item])
    }
  }

  return Array.from(byIngredient, ([ingredientId, batches]): StockIngredient => {
    const [expiringOn] = batches.flatMap((batch) => {
      return (isExpiringSoon(batch, today) && batch.expiresOn !== undefined) ? [batch.expiresOn] : []
    })
      // eslint-disable-next-line unicorn/no-array-sort -- Hermes has no `Array#toSorted`; `flatMap` made the copy.
      .sort((first, second) => {
        return Temporal.PlainDate.compare(first, second)
      })

    return { ingredientId, name: batches[0]?.name ?? '', batches, expiringOn }
  })
    // eslint-disable-next-line unicorn/no-array-sort -- Hermes has no `Array#toSorted`; `Array.from` made the copy.
    .sort((first, second) => {
      if (first.expiringOn !== undefined && second.expiringOn !== undefined) {
        return Temporal.PlainDate.compare(first.expiringOn, second.expiringOn) || first.name.localeCompare(second.name)
      }

      if (first.expiringOn !== second.expiringOn) {
        return first.expiringOn === undefined ? 1 : -1
      }

      return first.name.localeCompare(second.name)
    })
}

/** The days a date can be chosen among, from today. */
const upcomingDays = (today: Temporal.PlainDate, count: number) => {
  return Array.from({ length: count }, (_, index) => {
    return today.add({ days: index })
  })
}

export { changeOf, EXPIRING_DAYS, FALLBACK_LOCATION, groupByLocation, isExpiringSoon, toStockIngredients, upcomingDays }
export type { LocationOption, PendingStockItem, StockIngredient, StockItem, StockItemChange, StockItemDraft, StockLocation, StockSuggestion }
