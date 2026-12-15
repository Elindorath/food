import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { createPageSchema, paginationSchema } from './pagination-schema.ts'

describe('pagination-schema', () => {
  describe('paginationSchema', () => {
    it.for([
      { input: {}, limit: 20 },
      { input: { limit: '50' }, limit: 50 },
      { input: { limit: '500' }, limit: 100 },
    ])('should read limit $input.limit as $limit', ({ input, limit }) => {
      expect(paginationSchema.parse(input).limit).toBe(limit)
    })

    it.for(['0', '-3', '2.5', 'abc'])('should refuse limit %j', (limit) => {
      expect(paginationSchema.safeParse({ limit }).success).toBe(false)
    })

    it('should keep the cursor as received', () => {
      expect(paginationSchema.parse({ cursor: 'abc' }).cursor).toBe('abc')
    })
  })

  describe(createPageSchema, () => {
    const pageSchema = createPageSchema('TestPage', z.object({ id: z.string() }))

    it('should require nextCursor, null on the last page', () => {
      expect(pageSchema.safeParse({ items: [] }).success).toBe(false)
      expect(pageSchema.parse({ items: [{ id: 'a' }], nextCursor: null })).toStrictEqual({ items: [{ id: 'a' }], nextCursor: null })
    })
  })
})
