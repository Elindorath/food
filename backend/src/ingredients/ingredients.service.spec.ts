import { describe, expect, it, vi } from 'vitest'

import { decodeCursor, encodeCursor } from '../common/api/cursor.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { ProblemException } from '../problems/problem.ts'
import { compileService } from '../testing/compile-service.ts'
import { createPageCursors } from '../testing/page-cursors.ts'

import { IngredientsRepository } from './ingredients.repository.ts'
import { IngredientsService } from './ingredients.service.ts'

const rows = [
  { id: '019b0f7e-0000-7000-8000-00000000000a', name: 'Sea salt', defaultAisleCode: 'spices', defaultUnitCode: 'g', isPrefix: true },
  { id: '019b0f7e-0000-7000-8000-00000000000b', name: 'Parsley', defaultAisleCode: 'spices', defaultUnitCode: 'g', isPrefix: false },
]

const createService = async () => {
  const search = vi.fn<IngredientsRepository['search']>().mockResolvedValue(rows)
  const { keys, pageCursors } = createPageCursors()

  const service = await compileService(IngredientsService, [
    { provide: IngredientsRepository, useValue: { search } },
    { provide: PageCursors, useValue: pageCursors },
  ])

  return { keys, search, service }
}

describe(IngredientsService, () => {
  it('should search every ingredient without text', async () => {
    expect.assertions(1)

    const { search, service } = await createService()

    await service.search({ limit: 20 })

    expect(search.mock.calls).toStrictEqual([[{ ids: undefined, text: '' }, { after: undefined, limit: 21 }]])
  })

  it('should answer the ingredients without their position, and resume after the last one for the same text', async () => {
    expect.assertions(3)

    const { keys, search, service } = await createService()
    const page = await service.search({ limit: 1, q: 'se' })

    expect(page.items).toStrictEqual([{ id: rows[0]?.id, name: 'Sea salt', defaultAisleCode: 'spices', defaultUnitCode: 'g' }])
    expect(decodeCursor(page.nextCursor ?? '', keys)).toStrictEqual({ id: rows[0]?.id, name: 'Sea salt', ids: '', isPrefix: true, q: 'se' })

    await service.search({ cursor: page.nextCursor ?? '', limit: 1, q: 'se' })

    expect(search.mock.calls[1]).toStrictEqual([{ ids: undefined, text: 'se' }, { after: { id: rows[0]?.id, name: 'Sea salt', ids: '', isPrefix: true, q: 'se' }, limit: 2 }])
  })

  it('should refuse the cursor of another search', async () => {
    expect.assertions(1)

    const { keys, service } = await createService()
    const cursor = encodeCursor({ id: rows[0]?.id, name: 'Sea salt', ids: '', isPrefix: true, q: 'se' }, [keys[0] ?? new Uint8Array()])

    await expect(service.search({ cursor, limit: 1, q: 'sea' })).rejects.toBeInstanceOf(ProblemException)
  })

  it('should resume for the same ids in any order, and refuse the cursor of other ids', async () => {
    expect.assertions(2)

    const [first = '', second = ''] = rows.map((row) => {
      return row.id
    })
    const { search, service } = await createService()
    const page = await service.search({ ids: [first, second], limit: 1 })

    await service.search({ cursor: page.nextCursor ?? '', ids: [second, first, first], limit: 1 })

    expect(search.mock.calls[1]?.[1].after).toMatchObject({ id: first })
    await expect(service.search({ cursor: page.nextCursor ?? '', ids: [first], limit: 1 })).rejects.toBeInstanceOf(ProblemException)
  })
})
