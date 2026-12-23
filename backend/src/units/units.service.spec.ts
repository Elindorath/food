import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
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
  return { abbreviation: code, code, dimension: 'MASS', label: code, system: null, toBase: null }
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

  it('should give the factor of a unit as a number, and none for a count unit', async () => {
    expect.assertions(1)

    const ounce: Row = { ...createRow('oz'), system: 'US', toBase: new Decimal('28.349523125') }
    const repository = { findPage: vi.fn<UnitsRepository['findPage']>().mockResolvedValue([ounce, createRow('piece')]) }
    const service = await compileService(UnitsService, [
      { provide: UnitsRepository, useValue: repository },
      { provide: PageCursors, useValue: createPageCursors().pageCursors },
    ])

    await expect(service.list({ limit: 2 })).resolves.toStrictEqual({
      items: [{ ...ounce, toBase: 28.349523125 }, createRow('piece')],
      nextCursor: null,
    })
  })
})
