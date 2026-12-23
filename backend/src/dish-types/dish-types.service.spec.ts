import { describe, expect, it, vi } from 'vitest'

import { decodeCursor } from '../common/api/cursor.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { compileService } from '../testing/compile-service.ts'
import { createPageCursors } from '../testing/page-cursors.ts'

import { DishTypesRepository } from './dish-types.repository.ts'
import { DishTypesService } from './dish-types.service.ts'

import type { AsyncReturnType } from 'type-fest'

type Row = AsyncReturnType<DishTypesRepository['findPage']>[number]

const PHOTO_ID = '019b0f7e-0000-7000-8000-0000000000d1'

const createRow = (code: string, rank: number, photoId: string | null = null): Row => {
  return { photoId, code, label: code, rank }
}

describe(DishTypesService, () => {
  it('should give the address of the small photos, and resume after the rank of the last dish type of the previous page', async () => {
    expect.assertions(3)

    const repository = {
      findPage: vi.fn<DishTypesRepository['findPage']>().mockResolvedValue([createRow('STARTER', 10, PHOTO_ID), createRow('MAIN', 20), createRow('DESSERT', 30)]),
    }
    const { keys, pageCursors } = createPageCursors()
    const service = await compileService(DishTypesService, [
      { provide: DishTypesRepository, useValue: repository },
      { provide: PageCursors, useValue: pageCursors },
    ])
    const page = await service.list({ limit: 2 })

    expect(page.items).toStrictEqual([
      { code: 'STARTER', imageUrl: `/photos/${PHOTO_ID}?size=small`, label: 'STARTER', rank: 10 },
      { code: 'MAIN', imageUrl: null, label: 'MAIN', rank: 20 },
    ])
    expect(decodeCursor(page.nextCursor ?? '', keys)).toStrictEqual({ lastRank: 20 })

    await service.list({ cursor: page.nextCursor ?? '', limit: 2 })

    expect(repository.findPage.mock.calls).toStrictEqual([[{ afterRank: undefined, limit: 3 }], [{ afterRank: 20, limit: 3 }]])
  })
})
