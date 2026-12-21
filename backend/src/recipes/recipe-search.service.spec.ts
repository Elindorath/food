import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { describe, expect, it, vi } from 'vitest'

import { decodeCursor, encodeCursor } from '../common/api/cursor.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { ProblemException } from '../problems/problem.ts'
import { compileService } from '../testing/compile-service.ts'
import { createPageCursors } from '../testing/page-cursors.ts'

import { RecipeSearchRepository } from './recipe-search.repository.ts'
import { RecipeSearchService } from './recipe-search.service.ts'

const ID = '019b0f7e-0000-7000-8000-00000000000a'
const row = {
  id: ID,
  averageRating: new Decimal('4.5'),
  cookDuration: Temporal.Duration.from({ minutes: 10 }),
  difficulty: 2,
  dishTypeCode: 'MAIN',
  photoUrl: null,
  prepDuration: Temporal.Duration.from({ minutes: 15 }),
  ratingCount: 2,
  score: 0.8333333,
  title: 'Spaghetti',
  totalDuration: Temporal.Duration.from({ minutes: 25 }),
}

const createService = async () => {
  // One row more than a page of one: a next page exists.
  const search = vi.fn<RecipeSearchRepository['search']>().mockResolvedValue([row, row])
  const count = vi.fn<RecipeSearchRepository['count']>().mockResolvedValue(7)
  const { keys, pageCursors } = createPageCursors()

  const service = await compileService(RecipeSearchService, [
    { provide: RecipeSearchRepository, useValue: { count, search } },
    { provide: PageCursors, useValue: pageCursors },
  ])

  return { count, keys, search, service }
}

describe(RecipeSearchService, () => {
  it('should answer the summaries and the total of the text', async () => {
    expect.assertions(3)

    const { count, service } = await createService()
    const { items, total } = await service.search({ limit: 1, q: 'pasta', sort: 'RELEVANCE' })

    expect(items).toStrictEqual([{ id: ID, cookDuration: 'PT10M', difficulty: 2, dishTypeCode: 'MAIN', photoUrl: null, prepDuration: 'PT15M', ratingAverage: 4.5, ratingCount: 2, title: 'Spaghetti' }])
    expect(total).toBe(7)
    expect(count.mock.calls).toStrictEqual([['pasta']])
  })

  it.for([
    { position: { id: ID, q: 'pasta', score: 0.8333333, sort: 'RELEVANCE', title: 'Spaghetti' }, sort: 'RELEVANCE' },
    { position: { id: ID, q: 'pasta', sort: 'DURATION', totalDuration: 'PT25M' }, sort: 'DURATION' },
    { position: { id: ID, averageRating: '4.5', q: 'pasta', sort: 'RATING' }, sort: 'RATING' },
  ] as const)('should resume after the last recipe sorted by $sort', async ({ position, sort }) => {
    expect.assertions(2)

    const { keys, search, service } = await createService()
    const page = await service.search({ limit: 1, q: 'pasta', sort })

    expect(decodeCursor(page.nextCursor ?? '', keys)).toStrictEqual(position)

    await service.search({ cursor: page.nextCursor ?? '', limit: 1, q: 'pasta', sort })

    expect(search.mock.calls[1]?.[0]).toStrictEqual({ sort, text: 'pasta' })
  })

  it('should read back the position of the cursor as the repository compares it', async () => {
    expect.assertions(1)

    const { keys, search, service } = await createService()
    const cursor = encodeCursor({ id: ID, averageRating: '4.5', q: 'pasta', sort: 'RATING' }, [keys[0] ?? new Uint8Array()])

    await service.search({ cursor, limit: 1, q: 'pasta', sort: 'RATING' })

    expect(search.mock.calls[0]?.[1]).toStrictEqual({ after: { id: ID, averageRating: new Decimal('4.5'), q: 'pasta', sort: 'RATING' }, limit: 2 })
  })

  it.for([
    { case: 'another text', q: 'pastas', sort: 'RELEVANCE' },
    { case: 'another sort', q: 'pasta', sort: 'DURATION' },
  ] as const)('should refuse the cursor of $case', async ({ q, sort }) => {
    expect.assertions(1)

    const { keys, service } = await createService()
    const cursor = encodeCursor({ id: ID, q: 'pasta', score: 0.5, sort: 'RELEVANCE', title: 'Spaghetti' }, [keys[0] ?? new Uint8Array()])

    await expect(service.search({ cursor, limit: 1, q, sort })).rejects.toBeInstanceOf(ProblemException)
  })
})
