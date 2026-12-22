import { parseQuantity } from '@/components/recipe/recipe-form'
import { FALLBACK_LOCATION } from '@/components/stock/stock'

import type { StockItem, StockItemChange, StockItemDraft } from '@/components/stock/stock'

import type { CreateStockItem } from './gen/types/CreateStockItem'
import type { Staple } from './gen/types/Staple'
import type { StockItem as ApiStockItem } from './gen/types/StockItem'
import type { StockItemPatch } from './gen/types/StockItemPatch'

/** A quantity and its unit, or neither when the quantity is not a positive number or has no unit. */
const countOf = ({ quantity = '', unitCode }: StockItemDraft) => {
  const value = parseQuantity(quantity)

  return (value === undefined || unitCode === undefined) ? { quantity: null, unitCode: null } : { quantity: value, unitCode }
}

/** A staple of `GET /me/staples`: a basic, without batch. */
const toBasic = ({ ingredientId, name }: Staple): StockItem => {
  return { id: `basic:${ingredientId}`, ingredientId, name, isBasic: true }
}

/** The body of `POST /me/stock-items` for a batch completed in « Nouvel article ». */
const toCreateStockItem = (id: string, ingredientId: string, draft: StockItemDraft): CreateStockItem => {
  return {
    id,
    ingredientId,
    bestBefore: draft.expiresOn?.toString() ?? null,
    locationCode: draft.location ?? FALLBACK_LOCATION,
    ...countOf(draft),
  }
}

/** A batch of `GET /me/stock-items`, as the stock shows it. */
const toStockItem = (item: ApiStockItem): StockItem => {
  return {
    id: item.id,
    ingredientId: item.ingredientId,
    name: item.name,
    expiresOn: item.bestBefore === null ? undefined : Temporal.PlainDate.from(item.bestBefore),
    isBasic: false,
    location: item.locationCode,
    quantity: item.quantity === null ? undefined : String(item.quantity),
    unitCode: item.unitCode ?? undefined,
  }
}

/** The groups of `edited` that `change` touches, as one write at `changedAt`; undefined when none can be sent. */
const toStockItemPatch = (change: StockItemChange, edited: StockItemDraft, changedAt: string): StockItemPatch | undefined => {
  const patch = {
    ...(('quantity' in change || 'unitCode' in change) && countOf(edited)),
    ...('expiresOn' in change && { bestBefore: edited.expiresOn?.toString() ?? null }),
    ...('location' in change && edited.location !== undefined && { locationCode: edited.location }),
  }

  return Object.keys(patch).length === 0 ? undefined : { ...patch, changedAt }
}

export { toBasic, toCreateStockItem, toStockItem, toStockItemPatch }
