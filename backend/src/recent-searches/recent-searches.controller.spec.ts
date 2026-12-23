import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { RecentSearchesController } from './recent-searches.controller.ts'
import { RecentSearchesService } from './recent-searches.service.ts'

const RECENT_SEARCHES = { queries: ['pancakes', 'apple pie'] }
const principal = { sessionId: 'development', userId: DEVELOPMENT_USER_ID }

const recentSearchesService = {
  add: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  list: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  remove: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(RecentSearchesController, [{ provide: RecentSearchesService, useValue: recentSearchesService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(RecentSearchesController, () => {
  describe('list (GET /me/recent-searches)', () => {
    it('should answer the recent searches', async ({ app }) => {
      expect.assertions(3)

      recentSearchesService.list.mockClear().mockResolvedValueOnce(RECENT_SEARCHES)

      const response = await app.inject({ method: 'GET', url: '/me/recent-searches' })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual(RECENT_SEARCHES)
      expect(recentSearchesService.list.mock.calls).toStrictEqual([[principal]])
    })
  })

  describe('add (POST /me/recent-searches)', () => {
    it('should pass the trimmed text, and answer the recent searches as they are now', async ({ app }) => {
      expect.assertions(3)

      recentSearchesService.add.mockClear().mockResolvedValueOnce(RECENT_SEARCHES)

      const response = await app.inject({ method: 'POST', payload: { query: ' pancakes ' }, url: '/me/recent-searches' })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual(RECENT_SEARCHES)
      expect(recentSearchesService.add.mock.calls).toStrictEqual([[principal, 'pancakes']])
    })

    it.for([
      { payload: { query: '  ' }, pointer: '/query' },
      { payload: { query: 'a'.repeat(101) }, pointer: '/query' },
      { payload: { at: 1, query: 'pancakes' }, pointer: '' },
    ])('should refuse $payload at "$pointer"', async ({ payload, pointer }, { app }) => {
      expect.assertions(2)

      const response = await app.inject({ method: 'POST', payload, url: '/me/recent-searches' })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors: [{ pointer }] })
    })
  })

  describe('remove (DELETE /me/recent-searches/:query)', () => {
    it('should pass the decoded text', async ({ app }) => {
      expect.assertions(2)

      recentSearchesService.remove.mockClear().mockResolvedValueOnce(undefined)

      const response = await app.inject({ method: 'DELETE', url: `/me/recent-searches/${encodeURIComponent('beef / 4 servings')}` })

      expect(response.statusCode).toBe(204)
      expect(recentSearchesService.remove.mock.calls).toStrictEqual([[principal, 'beef / 4 servings']])
    })
  })
})
