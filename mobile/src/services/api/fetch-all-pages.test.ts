import { describe, expect, it, vi } from 'vitest'

import { fetchAllPages } from './fetch-all-pages'

describe(fetchAllPages, () => {
  it('should follow nextCursor until it is null', async () => {
    expect.assertions(2)

    const fetchPage = vi.fn<Parameters<typeof fetchAllPages<number>>[0]>()
      .mockResolvedValueOnce({ items: [1, 2], nextCursor: 'c2' })
      .mockResolvedValueOnce({ items: [3], nextCursor: null })

    await expect(fetchAllPages(fetchPage)).resolves.toStrictEqual([1, 2, 3])
    expect(fetchPage.mock.calls).toStrictEqual([[undefined], ['c2']])
  })
})
