import { describe, expect, it as baseIt } from 'vitest'

import { createApiApp } from '../testing/create-api-app.ts'

import { ClimateZonesController } from './climate-zones.controller.ts'
import { ClimateZonesService } from './climate-zones.service.ts'

const climateZone = { code: 'FR', label: 'Metropolitan France' }
const calls: unknown[][] = []
const climateZonesService = {
  list: (...parameters: unknown[]) => {
    calls.push(parameters)

    return { items: [{ ...climateZone, retiredAt: null }], nextCursor: null }
  },
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(ClimateZonesController, [{ provide: ClimateZonesService, useValue: climateZonesService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe('GET /climate-zones', () => {
  it('should list the climate zones with the pagination read from the query, and only the fields of ClimateZonePage', async ({ app }) => {
    expect.assertions(3)

    calls.length = 0

    const response = await app.inject({ method: 'GET', url: '/climate-zones?cursor=abc&limit=5' })

    expect(response.statusCode).toBe(200)
    expect(calls).toStrictEqual([[{ cursor: 'abc', limit: 5 }]])
    expect(response.json()).toStrictEqual({ items: [climateZone], nextCursor: null })
  })
})
