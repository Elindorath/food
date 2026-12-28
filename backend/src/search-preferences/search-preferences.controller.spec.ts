import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { SearchPreferencesController } from './search-preferences.controller.ts'
import { SearchPreferencesService } from './search-preferences.service.ts'

const CHANGED_AT = '2026-12-28T10:00:00.000Z'
const URL = '/me/search-preferences'
const PREFERENCES = { changedAt: CHANGED_AT, climateZoneCode: 'FR', seasonMatch: 'IN_SEASON' }
const principal = { sessionId: 'development', userId: DEVELOPMENT_USER_ID }

const searchPreferencesService = {
  get: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  set: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(SearchPreferencesController, [{ provide: SearchPreferencesService, useValue: searchPreferencesService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(SearchPreferencesController, () => {
  it('should answer the preferences of the caller', async ({ app }) => {
    expect.assertions(3)

    searchPreferencesService.get.mockClear().mockResolvedValueOnce(PREFERENCES)

    const response = await app.inject({ method: 'GET', url: URL })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toStrictEqual(PREFERENCES)
    expect(searchPreferencesService.get.mock.calls).toStrictEqual([[principal]])
  })

  it('should pass the change and its time, and answer the preferences as they are now', async ({ app }) => {
    expect.assertions(3)

    searchPreferencesService.set.mockClear().mockResolvedValueOnce(PREFERENCES)

    const response = await app.inject({ method: 'PUT', payload: { ...PREFERENCES, seasonMatch: null }, url: URL })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toStrictEqual(PREFERENCES)
    expect(searchPreferencesService.set.mock.calls).toStrictEqual([[principal, { changedAt: Temporal.Instant.from(CHANGED_AT), climateZoneCode: 'FR', seasonMatch: null }]])
  })

  it.for([
    { payload: { ...PREFERENCES, seasonMatch: 'WINTER' }, pointer: '/seasonMatch' },
    { payload: { ...PREFERENCES, climateZoneCode: '' }, pointer: '/climateZoneCode' },
    { payload: { climateZoneCode: 'FR', seasonMatch: null }, pointer: '/changedAt' },
  ])('should refuse $payload at $pointer', async ({ payload, pointer }, { app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'PUT', payload, url: URL })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ errors: [{ pointer }] })
  })
})
