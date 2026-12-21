import { describe, expect, it, vi } from 'vitest'

import { decodeCursor } from '../common/api/cursor.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { compileService } from '../testing/compile-service.ts'
import { createPageCursors } from '../testing/page-cursors.ts'

import { DishTypesRepository } from './dish-types.repository.ts'
import { DishTypesService } from './dish-types.service.ts'

import type { AsyncReturnType } from 'type-fest'

type Row = AsyncReturnType<DishTypesRepository['findPage']>[number]

const createRow = (code: string, rank: number): Row => {
  return { code, imageUrl: null, label: code, rank }
}

describe(DishTypesService, () => {
  it('should resume after the rank of the last dish type of the previous page', async () => {
    expect.assertions(3)

    const repository = {
      findPage: vi.fn<DishTypesRepository['findPage']>().mockResolvedValue([createRow('STARTER', 10), createRow('MAIN', 20), createRow('DESSERT', 30)]),
    }
    const { keys, pageCursors } = createPageCursors()
    const service = await compileService(DishTypesService, [
      { provide: DishTypesRepository, useValue: repository },
      { provide: PageCursors, useValue: pageCursors },
    ])
    const page = await service.list({ limit: 2 })

    expect(page.items).toStrictEqual([createRow('STARTER', 10), createRow('MAIN', 20)])
    expect(decodeCursor(page.nextCursor ?? '', keys)).toStrictEqual({ lastRank: 20 })

    await service.list({ cursor: page.nextCursor ?? '', limit: 2 })

    expect(repository.findPage.mock.calls).toStrictEqual([[{ afterRank: undefined, limit: 3 }], [{ afterRank: 20, limit: 3 }]])
  })
})
