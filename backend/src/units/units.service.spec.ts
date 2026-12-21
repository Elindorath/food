import { describe, expect, it, vi } from 'vitest'

import { decodeCursor } from '../common/api/cursor.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { compileService } from '../testing/compile-service.ts'
import { createPageCursors } from '../testing/page-cursors.ts'

import { UnitsRepository } from './units.repository.ts'
import { UnitsService } from './units.service.ts'

import type { AsyncReturnType } from 'type-fest'

type Row = AsyncReturnType<UnitsRepository['findPage']>[number]

const createRow = (code: string): Row => {
  return { abbreviation: code, code, dimension: 'MASS', label: code }
}

describe(UnitsService, () => {
  it('should resume after the code of the last unit of the previous page', async () => {
    expect.assertions(3)

    const repository = {
      findPage: vi.fn<UnitsRepository['findPage']>().mockResolvedValue([createRow('g'), createRow('kg'), createRow('l')]),
    }
    const { keys, pageCursors } = createPageCursors()
    const service = await compileService(UnitsService, [
      { provide: UnitsRepository, useValue: repository },
      { provide: PageCursors, useValue: pageCursors },
    ])
    const page = await service.list({ limit: 2 })

    expect(page.items).toStrictEqual([createRow('g'), createRow('kg')])
    expect(decodeCursor(page.nextCursor ?? '', keys)).toStrictEqual({ lastCode: 'kg' })

    await service.list({ cursor: page.nextCursor ?? '', limit: 2 })

    expect(repository.findPage.mock.calls).toStrictEqual([[{ afterCode: undefined, limit: 3 }], [{ afterCode: 'kg', limit: 3 }]])
  })
})
