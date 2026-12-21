import * as z from 'zod'

const DEFAULT_PAGE_SIZE = 20
const MAX_PAGE_SIZE = 100

// `limit` is a hint: a larger value is brought down to the maximum, and a page may hold fewer items.
const paginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int()
    .min(1)
    .default(DEFAULT_PAGE_SIZE)
    .transform((limit) => {
      return Math.min(limit, MAX_PAGE_SIZE)
    })
    .meta({ description: `Page size, ${DEFAULT_PAGE_SIZE} by default. A value above ${MAX_PAGE_SIZE} is brought down to ${MAX_PAGE_SIZE}.` }),
})

// `nextCursor` is null on the last page.
const createPageSchema = <Item extends z.ZodType>(id: string, item: Item) => {
  return z.object({ items: z.array(item), nextCursor: z.string().nullable() }).meta({ id })
}

export { createPageSchema, paginationSchema }
