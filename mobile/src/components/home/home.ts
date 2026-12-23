import { formatUnit, parseQuantity } from '@/components/recipe/recipe-form'
import { toShownAmount } from '@/components/recipe/shown-quantity'
import { isExpiringSoon } from '@/components/stock/stock'

import type { I18n } from '@lingui/core'

import type { UnitOption } from '@/components/recipe/recipe-form'
import type { StockItem } from '@/components/stock/stock'

import type { ExpiringItem } from './home-sections'

type DatedItem = StockItem & { expiresOn: Temporal.PlainDate; }

type Shown = {
  i18n: I18n;
  today: Temporal.PlainDate;
  units: UnitOption[];
}

const isDated = (item: StockItem): item is DatedItem => {
  return item.expiresOn !== undefined
}

/** The batches to use within 3 days, expired ones included, by date then name. */
const toExpiringItems = (items: StockItem[], { i18n, today, units }: Shown): ExpiringItem[] => {
  return items
    .filter((item) => {
      return isExpiringSoon(item, today)
    })
    .filter(isDated)
    // eslint-disable-next-line unicorn/no-array-sort -- Hermes has no `Array#toSorted`; `filter` made the copy.
    .sort((first, second) => {
      return Temporal.PlainDate.compare(first.expiresOn, second.expiresOn) || first.name.localeCompare(second.name)
    })
    .map(({ id, name, expiresOn, quantity = '', unitCode = '' }) => {
      const parsed = parseQuantity(quantity)
      const amount = parsed === undefined ? undefined : toShownAmount(i18n, { quantity: parsed, unitCode }, { units })

      return { id, name, expiresOn, quantity: amount?.quantity ?? '', unit: formatUnit(amount?.unit) }
    })
}

export { toExpiringItems }
