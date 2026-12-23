import { randomBytes } from 'node:crypto'

import { ConfigService } from '@nestjs/config'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { describe, expect, it, vi } from 'vitest'

import { decodeCursor, encodeCursor } from '../common/api/cursor.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { ProblemException } from '../problems/problem.ts'
import { compileService } from '../testing/compile-service.ts'

import { MyRecipesService } from './my-recipes.service.ts'
import { RecipesRepository } from './recipes.repository.ts'

import type { AsyncReturnType } from 'type-fest'

type Row = AsyncReturnType<RecipesRepository['findSummariesOf']>[number]

const KEY_LENGTH = 32
const principal = { sessionId: 'development', userId: '019b0f7e-0000-7000-8000-000000000001' }

const createRow = (id: string, overrides: Partial<Row> = {}): Row => {
  return {
    id,
    photoId: null,
    averageRating: null,
    cookDuration: Temporal.Duration.from({ hours: 1 }),
    difficulty: 2,
    dishTypeCode: 'MAIN',
    prepDuration: Temporal.Duration.from({ minutes: 30 }),
    ratingCount: 0,
    title: `Recipe ${id}`,
    ...overrides,
  }
}

const createService = async (rows: Row[], keys = [new Uint8Array(randomBytes(KEY_LENGTH))]) => {
  const findSummariesOf = vi.fn<RecipesRepository['findSummariesOf']>().mockResolvedValue(rows)
  const service = await compileService(MyRecipesService, [
    { provide: RecipesRepository, useValue: { findSummariesOf } },
    { provide: PageCursors, useValue: new PageCursors(new ConfigService({ api: { cursorKeys: keys } })) },
  ])

  return { findSummariesOf, keys, service }
}

describe(MyRecipesService, () => {
  it('should read one row more than the page for the user of the principal', async () => {
    expect.assertions(1)

    const { findSummariesOf, service } = await createService([])

    await service.list(principal, { limit: 20 })

    expect(findSummariesOf.mock.calls).toStrictEqual([[principal.userId, { afterId: undefined, limit: 21 }]])
  })

  it('should write durations in ISO 8601, the average as a number and the address of the small photo', async () => {
    expect.assertions(1)

    const row = createRow('019b0f7e-0000-7000-8000-00000000000a', { photoId: '019b0f7e-0000-7000-8000-0000000000d1', averageRating: new Decimal('4.5'), ratingCount: 2 })
    const { service } = await createService([row])

    await expect(service.list(principal, { limit: 20 })).resolves.toStrictEqual({
      items: [{
        id: row.id,
        cookDuration: 'PT1H',
        difficulty: 2,
        dishTypeCode: 'MAIN',
        photoUrl: '/photos/019b0f7e-0000-7000-8000-0000000000d1?size=small',
        prepDuration: 'PT30M',
        ratingAverage: 4.5,
        ratingCount: 2,
        title: row.title,
      }],
      nextCursor: null,
    })
  })

  it('should have no average for a recipe without rating', async () => {
    expect.assertions(1)

    const { service } = await createService([createRow('019b0f7e-0000-7000-8000-00000000000a')])
    const page = await service.list(principal, { limit: 20 })

    expect(page.items[0]?.ratingAverage).toBeNull()
  })

  it('should give a cursor after the last item when a next page exists, and resume from it', async () => {
    expect.assertions(3)

    const rows = ['c', 'b', 'a'].map((suffix) => {
      return createRow(`019b0f7e-0000-7000-8000-00000000000${suffix}`)
    })
    const { findSummariesOf, keys, service } = await createService(rows)
    const page = await service.list(principal, { limit: 2 })

    expect(page.items.map((item) => {
      return item.id
    })).toStrictEqual([rows[0]?.id, rows[1]?.id])
    expect(decodeCursor(page.nextCursor ?? '', keys)).toStrictEqual({ lastId: rows[1]?.id })

    await service.list(principal, { cursor: page.nextCursor ?? '', limit: 2 })

    expect(findSummariesOf.mock.calls[1]?.[1]).toStrictEqual({ afterId: rows[1]?.id, limit: 3 })
  })

  it('should have no cursor on the last page', async () => {
    expect.assertions(1)

    const { service } = await createService([createRow('019b0f7e-0000-7000-8000-00000000000a')])

    await expect(service.list(principal, { limit: 1 })).resolves.toMatchObject({ nextCursor: null })
  })

  it('should refuse a cursor whose content is not a recipe position', async () => {
    expect.assertions(1)

    const key = new Uint8Array(randomBytes(KEY_LENGTH))
    const { service } = await createService([], [key])

    await expect(service.list(principal, { cursor: encodeCursor({ lastId: 'abc' }, [key]), limit: 20 })).rejects.toBeInstanceOf(ProblemException)
  })
})
