import { queryOptions, useQuery } from '@tanstack/react-query'

import { fetchAllPages } from './fetch-all-pages'
import { listStaples } from './gen/clients/listStaples'
import { listStockItems } from './gen/clients/listStockItems'
import { toBasic, toStockItem } from './to-stock-item'

import type { Staple } from './gen/types/Staple'
import type { StockItem } from './gen/types/StockItem'

const PAGE_LIMIT = 100

/** The batches and the staples of the caller, read together. */
type Stock = { items: StockItem[]; staples: Staple[]; }

const stockKey = [{ url: '/me/stock-items' }, 'with-staples'] as const

const stockQueryOptions = queryOptions({
  queryKey: stockKey,
  queryFn: async ({ signal }): Promise<Stock> => {
    const [items, staples] = await Promise.all([
      fetchAllPages(async (cursor) => {
        return listStockItems({ query: { cursor, limit: PAGE_LIMIT }, signal }).unwrap()
      }),
      fetchAllPages(async (cursor) => {
        return listStaples({ query: { cursor, limit: PAGE_LIMIT }, signal }).unwrap()
      }),
    ])

    return { items, staples }
  },
  select: ({ items, staples }) => {
    return [
      ...items.map((item) => {
        return toStockItem(item)
      }),
      ...staples.map((staple) => {
        return toBasic(staple)
      }),
    ]
  },
})

/** The batches by location, then ingredient name, followed by the basics by name; not read while `enabled` is false. */
const useStock = ({ enabled = true }: { enabled?: boolean; } = {}) => {
  return useQuery({ ...stockQueryOptions, enabled })
}

export { stockKey, useStock }
export type { Stock }
