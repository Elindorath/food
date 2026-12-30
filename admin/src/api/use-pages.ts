import { infiniteQueryOptions, keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'

type Page<Item> = { items: Item[]; nextCursor: string | null; }
type ReadPage<Item> = (page: { limit: number; cursor?: string; }, signal: AbortSignal) => Promise<Page<Item>>

const PAGE_SIZE = 50
const FIRST_PAGE: string | null = null

/** The items of a collection, page by page. The previous ones stay on screen while the filters change. */
export const usePages = <Item>(queryKey: readonly unknown[], readPage: ReadPage<Item>) => {
  return useInfiniteQuery(pagesQueryOptions(queryKey, readPage))
}

const pagesQueryOptions = <Item>(queryKey: readonly unknown[], readPage: ReadPage<Item>) => {
  return infiniteQueryOptions({
    queryFn: async ({ pageParam, signal }) => {
      return readPage({ limit: PAGE_SIZE, ...(pageParam !== null && { cursor: pageParam }) }, signal)
    },
    initialPageParam: FIRST_PAGE,
    placeholderData: keepPreviousData,
    getNextPageParam: ({ nextCursor }: Page<Item>) => {
      return nextCursor
    },
    queryKey,
    select: ({ pages }) => {
      return pages.flatMap(({ items }) => {
        return items
      })
    },
  })
}
