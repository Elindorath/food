import { describe, expect, it, vi } from 'vitest'

import { decodeCursor } from '../common/api/cursor.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { compileService } from '../testing/compile-service.ts'
import { createPageCursors } from '../testing/page-cursors.ts'

import { StorageLocationKindsRepository } from './storage-location-kinds.repository.ts'
import { StorageLocationKindsService } from './storage-location-kinds.service.ts'

import type { AsyncReturnType } from 'type-fest'

type Row = AsyncReturnType<StorageLocationKindsRepository['findPage']>[number]

const createRow = (code: string, rank: number): Row => {
  return { code, label: code, rank }
}

describe(StorageLocationKindsService, () => {
  it('should resume after the rank of the last storage location kind of the previous page', async () => {
    expect.assertions(3)

    const repository = {
      findPage: vi.fn<StorageLocationKindsRepository['findPage']>().mockResolvedValue([createRow('fridge', 10), createRow('freezer', 20), createRow('pantry', 30)]),
    }
    const { keys, pageCursors } = createPageCursors()
    const service = await compileService(StorageLocationKindsService, [
      { provide: StorageLocationKindsRepository, useValue: repository },
      { provide: PageCursors, useValue: pageCursors },
    ])
    const page = await service.list({ limit: 2 })

    expect(page.items).toStrictEqual([createRow('fridge', 10), createRow('freezer', 20)])
    expect(decodeCursor(page.nextCursor ?? '', keys)).toStrictEqual({ lastRank: 20 })

    await service.list({ cursor: page.nextCursor ?? '', limit: 2 })

    expect(repository.findPage.mock.calls).toStrictEqual([[{ afterRank: undefined, limit: 3 }], [{ afterRank: 20, limit: 3 }]])
  })
})
