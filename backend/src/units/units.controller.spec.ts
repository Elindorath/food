import { describe, expect, it as baseIt } from 'vitest'

import { createApiApp } from '../testing/create-api-app.ts'

import { UnitsController } from './units.controller.ts'
import { UnitsService } from './units.service.ts'

const unit = { abbreviation: 'g', code: 'g', dimension: 'MASS', label: 'gram', system: 'METRIC', toBase: 1 }
const calls: unknown[][] = []
const unitsService = {
  list: (...parameters: unknown[]) => {
    calls.push(parameters)

    return { items: [{ ...unit, retiredAt: null }], nextCursor: null }
  },
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(UnitsController, [{ provide: UnitsService, useValue: unitsService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe('GET /units', () => {
  it('should list the units with the pagination read from the query, and only the fields of UnitPage', async ({ app }) => {
    expect.assertions(3)

    calls.length = 0

    const response = await app.inject({ method: 'GET', url: '/units?cursor=abc&limit=5' })

    expect(response.statusCode).toBe(200)
    expect(calls).toStrictEqual([[{ cursor: 'abc', limit: 5 }]])
    expect(response.json()).toStrictEqual({ items: [unit], nextCursor: null })
  })
})
