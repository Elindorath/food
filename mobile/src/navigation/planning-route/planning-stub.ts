import { vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'

import { renderNavigator } from '../render-navigator'

type Handler = (request: Request) => Promise<Response> | Response

const API_URL = 'https://api.test'
const MEAL_ID = '019b0f7e-0000-7000-8000-0000000000d1'
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'

// A week to come, so that none of its days is hidden as past.
const WEEK_OF = '2099-01-07'

const recipe = {
  id: RECIPE_ID,
  cookDuration: 'PT25M',
  difficulty: 2,
  dishTypeCode: 'MAIN',
  photoUrl: null,
  prepDuration: 'PT15M',
  ratingAverage: null,
  ratingCount: 0,
  title: 'Risotto',
}

const risotto = { id: MEAL_ID, date: '2099-01-08', recipe, recipeArchived: false, servings: 4, slot: 'DINNER' }

const problemResponse = () => {
  return Response.json({ status: 500, title: 'Internal Server Error', type: 'about:blank' }, {
    headers: { 'Content-Type': 'application/problem+json' },
    status: 500,
  })
}

const renderPlanning = async () => {
  await renderNavigator({ initialState: { routes: [{ name: 'tabs', state: { routes: [{ name: 'planning', params: { weekOf: WEEK_OF } }] } }] } })
}

/** The requests sent so far to `METHOD /path`. */
const requestsTo = (fetchStub: ReturnType<typeof stubApi>, route: string) => {
  return fetchStub.mock.calls.flatMap(([request]) => {
    const { pathname } = new URL(request.url)

    return `${request.method} ${pathname}` === route ? [request] : []
  })
}

/** Points the client at `API_URL` and answers each request by `METHOD /path`; by default, a risotto on Thursday's dinner. */
const stubApi = (handlers: { [route: string]: Handler; } = {}) => {
  client.setConfig({ baseURL: API_URL })

  const routes = new Map<string, Handler>(Object.entries({
    'GET /dish-types': () => {
      return Response.json({ items: [{ code: 'DESSERT', imageUrl: null, label: 'Dessert', rank: 30 }], nextCursor: null })
    },
    'GET /me/meal-plan-entries': () => {
      return Response.json({ items: [risotto], nextCursor: null })
    },
    'GET /me/recent-searches': () => {
      return Response.json({ queries: [] })
    },
    'GET /search-suggestions': () => {
      return Response.json({ ingredients: [], recipes: [] })
    },
    ...handlers,
  }))
  const fetchStub = vi.fn<(request: Request) => Promise<Response>>(async (request) => {
    const { pathname } = new URL(request.url)
    const handler = routes.get(`${request.method} ${pathname}`)

    if (handler === undefined) {
      throw new Error(`Unexpected ${request.method} ${request.url}`)
    }

    return handler(request)
  })

  vi.stubGlobal('fetch', fetchStub)

  return fetchStub
}

export { API_URL, MEAL_ID, problemResponse, recipe, RECIPE_ID, renderPlanning, requestsTo, risotto, stubApi }
