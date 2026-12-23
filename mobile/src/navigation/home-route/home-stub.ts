import { vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'

const API_URL = 'https://api.test'

const EMPTY_PAGE_PATHS = new Set(['/me/meal-plan-entries', '/me/recipes', '/me/staples', '/me/stock-items', '/units'])

/** Answers the requests of the home as for a first launch: no recipe, meal, batch or shopping item. Other requests fail. */
const stubEmptyHomeApi = () => {
  client.setConfig({ baseURL: API_URL })

  vi.stubGlobal('fetch', vi.fn<(request: Request) => Promise<Response>>(async (request) => {
    const { pathname } = new URL(request.url)

    if (EMPTY_PAGE_PATHS.has(pathname) && request.method === 'GET') {
      return Response.json({ items: [], nextCursor: null })
    }

    if (pathname === '/me/recipe-ideas' && request.method === 'GET') {
      return Response.json({ items: [] })
    }

    if (pathname === '/me/shopping-list' && request.method === 'GET') {
      return Response.json({ items: [], stocked: [] })
    }

    throw new Error(`Unexpected ${request.method} ${request.url}`)
  }))
}

export { stubEmptyHomeApi }
