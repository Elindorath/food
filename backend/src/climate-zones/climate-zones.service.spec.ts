import { describe, expect, it, vi } from 'vitest'

import { decodeCursor } from '../common/api/cursor.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { compileService } from '../testing/compile-service.ts'
import { createPageCursors } from '../testing/page-cursors.ts'

import { ClimateZonesRepository } from './climate-zones.repository.ts'
import { ClimateZonesService } from './climate-zones.service.ts'

const FRANCE = { code: 'FR', label: 'Metropolitan France' }
const REUNION = { code: 'RE', label: 'Reunion' }

describe(ClimateZonesService, () => {
  it('should resume after the code of the last climate zone of the previous page', async () => {
    expect.assertions(3)

    const repository = { findPage: vi.fn<ClimateZonesRepository['findPage']>().mockResolvedValue([FRANCE, REUNION]) }
    const { keys, pageCursors } = createPageCursors()
    const service = await compileService(ClimateZonesService, [
      { provide: ClimateZonesRepository, useValue: repository },
      { provide: PageCursors, useValue: pageCursors },
    ])
    const page = await service.list({ limit: 1 })

    expect(page.items).toStrictEqual([FRANCE])
    expect(decodeCursor(page.nextCursor ?? '', keys)).toStrictEqual({ lastCode: 'FR' })

    await service.list({ cursor: page.nextCursor ?? '', limit: 1 })

    expect(repository.findPage.mock.calls).toStrictEqual([[{ afterCode: undefined, limit: 2 }], [{ afterCode: 'FR', limit: 2 }]])
  })
})
