import { describe, expect, it, vi } from 'vitest'

import { fetchMainCourses } from './fetch-main-courses'
import { client } from './gen/.kubb/client'

import type { Slot } from '@/components/planning/planning'

const API_URL = 'https://api.test'

const slots: Slot[] = [
  { date: Temporal.PlainDate.from('2026-01-31'), meal: 'lunch' },
  { date: Temporal.PlainDate.from('2026-01-31'), meal: 'dinner' },
  { date: Temporal.PlainDate.from('2026-02-01'), meal: 'lunch' },
]

/** Answers each search with a recipe named after its months; returns the searches sent. */
const stubSearch = () => {
  client.setConfig({ baseURL: API_URL })

  const searches: string[] = []

  vi.stubGlobal('fetch', async (request: Request) => {
    const { searchParams: searchParameters } = new URL(request.url)

    searches.push(searchParameters.toString())

    return Response.json({ items: [{ id: `month ${searchParameters.get('seasonMonths') ?? 'any'}` }], nextCursor: null, total: 1 })
  })

  return searches
}

describe(fetchMainCourses, () => {
  it('should search once without a season', async () => {
    expect.assertions(2)

    const searches = stubSearch()

    await expect(fetchMainCourses({}, slots)).resolves.toStrictEqual(new Map([[1, ['month any']], [2, ['month any']]]))
    expect(searches).toStrictEqual(['dishTypeCodes=MAIN&limit=100'])
  })

  it('should search the season of each month of the slots, not of today', async () => {
    expect.assertions(2)

    const searches = stubSearch()

    await expect(fetchMainCourses({ seasonMatch: 'IN_SEASON', seasonMonths: [7] }, slots)).resolves.toStrictEqual(new Map([[1, ['month 1']], [2, ['month 2']]]))
    expect(searches).toHaveLength(2)
  })
})
