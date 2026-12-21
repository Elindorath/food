import { describe, expect, it, vi } from 'vitest'

import { decodeCursor } from '../common/api/cursor.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { compileService } from '../testing/compile-service.ts'
import { createPageCursors } from '../testing/page-cursors.ts'

import { CategoriesRepository } from './categories.repository.ts'
import { CategoriesService } from './categories.service.ts'

const rows = [
  { id: '019b0f7e-0000-7000-8000-00000000000a', kind: 'DISH_TYPE' as const, label: 'Dessert' },
  { id: '019b0f7e-0000-7000-8000-00000000000b', kind: 'TAG' as const, label: 'Quick' },
]

describe(CategoriesService, () => {
  it('should resume after the label and id of the last category of the previous page', async () => {
    expect.assertions(3)

    const repository = {
      findPage: vi.fn<CategoriesRepository['findPage']>().mockResolvedValue(rows),
    }
    const { keys, pageCursors } = createPageCursors()
    const service = await compileService(CategoriesService, [
      { provide: CategoriesRepository, useValue: repository },
      { provide: PageCursors, useValue: pageCursors },
    ])
    const page = await service.list({ limit: 1 })

    expect(page.items).toStrictEqual([rows[0]])
    expect(decodeCursor(page.nextCursor ?? '', keys)).toStrictEqual({ id: rows[0]?.id, label: 'Dessert' })

    await service.list({ cursor: page.nextCursor ?? '', limit: 1 })

    expect(repository.findPage.mock.calls[1]).toStrictEqual([{ after: { id: rows[0]?.id, label: 'Dessert' }, limit: 2 }])
  })
})
