import { describe, expect, it, vi } from 'vitest'

import { decodeCursor } from '../common/api/cursor.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { compileService } from '../testing/compile-service.ts'
import { createPageCursors } from '../testing/page-cursors.ts'

import { AisleKindsRepository } from './aisle-kinds.repository.ts'
import { AisleKindsService } from './aisle-kinds.service.ts'

import type { AsyncReturnType } from 'type-fest'

type Row = AsyncReturnType<AisleKindsRepository['findPage']>[number]

const createRow = (code: string, rank: number): Row => {
  return { code, defaultStorageLocationCode: null, label: code, rank }
}

describe(AisleKindsService, () => {
  it('should resume after the rank of the last aisle kind of the previous page', async () => {
    expect.assertions(3)

    const repository = {
      findPage: vi.fn<AisleKindsRepository['findPage']>().mockResolvedValue([createRow('produce', 10), createRow('dairy', 20), createRow('butcher', 30)]),
    }
    const { keys, pageCursors } = createPageCursors()
    const service = await compileService(AisleKindsService, [
      { provide: AisleKindsRepository, useValue: repository },
      { provide: PageCursors, useValue: pageCursors },
    ])
    const page = await service.list({ limit: 2 })

    expect(page.items).toStrictEqual([createRow('produce', 10), createRow('dairy', 20)])
    expect(decodeCursor(page.nextCursor ?? '', keys)).toStrictEqual({ lastRank: 20 })

    await service.list({ cursor: page.nextCursor ?? '', limit: 2 })

    expect(repository.findPage.mock.calls).toStrictEqual([[{ afterRank: undefined, limit: 3 }], [{ afterRank: 20, limit: 3 }]])
  })
})
