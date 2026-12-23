import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { describe, expect, it, vi } from 'vitest'

import { compileService } from '../testing/compile-service.ts'

import { RecipeIdeasRepository } from './recipe-ideas.repository.ts'
import { RecipeIdeasService } from './recipe-ideas.service.ts'

const PRINCIPAL = { sessionId: 'session', userId: '019b0f7e-0000-7000-8000-0000000a0101' }
const BUTTER = '019b0f7e-0000-7000-8000-0000000c0101'
const TODAY = Temporal.PlainDate.from('2026-12-23')
const RECENT_HOURS = 336

const row = {
  id: '019b0f7e-0000-7000-8000-0000000b0101',
  averageRating: new Decimal('4.5'),
  cookDuration: Temporal.Duration.from({ minutes: 10 }),
  difficulty: 2,
  dishTypeCode: 'MAIN',
  photoUrl: null,
  prepDuration: Temporal.Duration.from({ minutes: 15 }),
  ratingCount: 2,
  title: 'Tomato soup',
}

const createService = async () => {
  const find = vi.fn<RecipeIdeasRepository['find']>().mockResolvedValue([row])
  const service = await compileService(RecipeIdeasService, [{ provide: RecipeIdeasRepository, useValue: { find } }])

  return { find, service }
}

describe(RecipeIdeasService, () => {
  it('should answer the summaries of the ten best ideas', async () => {
    expect.assertions(2)

    const { find, service } = await createService()

    await expect(service.list(PRINCIPAL, { today: TODAY })).resolves.toStrictEqual({
      items: [{ id: row.id, cookDuration: 'PT10M', difficulty: 2, dishTypeCode: 'MAIN', photoUrl: null, prepDuration: 'PT15M', ratingAverage: 4.5, ratingCount: 2, title: 'Tomato soup' }],
    })
    expect(find.mock.calls[0]?.[1]).toBe(10)
  })

  it('should look back 14 days and ahead 3 days, with the preferences', async () => {
    expect.assertions(2)

    const { find, service } = await createService()
    const before = Temporal.Now.instant().subtract({ hours: RECENT_HOURS })

    await service.list(PRINCIPAL, { diet: 'VEGETARIAN', excludedIngredientIds: [BUTTER], today: TODAY })

    const criteria = find.mock.calls[0]?.[0]

    expect(criteria).toMatchObject({
      userId: PRINCIPAL.userId,
      excludedIngredientIds: [BUTTER],
      expiringUntil: Temporal.PlainDate.from('2026-12-26'),
      maxDietRank: 1,
      plannedAfter: Temporal.PlainDate.from('2026-12-09'),
    })
    expect(criteria?.cookedAfter.since(before).total('seconds')).toBeCloseTo(0, 0)
  })
})
