import { formatUnit } from '@/components/recipe/recipe-form'
import { isExpiringSoon } from '@/components/stock/stock'

import type { UnitOption } from '@/components/recipe/recipe-form'
import type { StockItem } from '@/components/stock/stock'

import type { ExpiringItem } from './home-sections'

type DatedItem = StockItem & { expiresOn: Temporal.PlainDate; }

const isDated = (item: StockItem): item is DatedItem => {
  return item.expiresOn !== undefined
}

/** The batches to use within 3 days, expired ones included, by date then name. */
const toExpiringItems = (items: StockItem[], units: UnitOption[], today: Temporal.PlainDate): ExpiringItem[] => {
  return items
    .filter((item) => {
      return isExpiringSoon(item, today)
    })
    .filter(isDated)
    // eslint-disable-next-line unicorn/no-array-sort -- Hermes has no `Array#toSorted`; `filter` made the copy.
    .sort((first, second) => {
      return Temporal.PlainDate.compare(first.expiresOn, second.expiresOn) || first.name.localeCompare(second.name)
    })
    .map(({ id, name, expiresOn, quantity = '', unitCode }) => {
      const unit = units.find(({ code }) => {
        return code === unitCode
      })

      return { id, name, expiresOn, quantity, unit: formatUnit(unit) }
    })
}

export { toExpiringItems }
