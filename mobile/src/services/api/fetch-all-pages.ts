type Page<Item> = { items: Item[]; nextCursor: string | null; }

/** The items of every page of a collection, following `nextCursor` until it is `null`. */
export async function fetchAllPages<Item>(fetchPage: (cursor: string | undefined) => Promise<Page<Item>>): Promise<Item[]> {
  const fetchFrom = async (cursor: string | undefined): Promise<Item[]> => {
    const page = await fetchPage(cursor)

    return page.nextCursor === null ? page.items : [...page.items, ...(await fetchFrom(page.nextCursor))]
  }

  return fetchFrom(undefined)
}
