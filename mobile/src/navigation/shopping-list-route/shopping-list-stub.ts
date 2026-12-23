import { vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'

type Handler = (request: Request) => Promise<Response> | Response

const API_URL = 'https://api.test'
const MEAL_ID = '019b0f7e-0000-7000-8000-0000000000d1'
const LEEK_ID = '019b0f7e-0000-7000-8000-0000000000f1'
const LEMON_ID = '019b0f7e-0000-7000-8000-0000000000f2'
const SALT_ID = '019b0f7e-0000-7000-8000-0000000000f3'

const leeks = {
  ingredientId: LEEK_ID,
  name: 'Poireau',
  added: null,
  aisleCode: 'produce',
  needs: [{ mealPlanEntryId: MEAL_ID, recipeId: 'r1', date: '2099-01-08', quantity: 3, recipeTitle: 'Tarte aux poireaux', slot: 'DINNER', unitCode: 'piece' }],
  quantity: 3,
  recipeNeeds: [],
  status: 'TO_BUY',
  unitCode: 'piece',
}

/** The bodies of the requests sent so far to `METHOD /path`. */
const bodiesTo = async (fetchStub: ReturnType<typeof stubApi>, route: string): Promise<unknown[]> => {
  return Promise.all(fetchStub.mock.calls.flatMap(([request]) => {
    const { pathname } = new URL(request.url)

    return `${request.method} ${pathname}` === route ? [request.clone().json() as Promise<unknown>] : []
  }))
}

const noContent = () => {
  return new Response(null, { status: 204 })
}

const refusal = () => {
  return Response.json({ status: 404, title: 'Not Found', type: 'about:blank' }, {
    headers: { 'Content-Type': 'application/problem+json' },
    status: 404,
  })
}

/** Points the client at `API_URL` and answers each request by `METHOD /path`; by default, leeks for a dinner. */
const stubApi = (handlers: { [route: string]: Handler; } = {}) => {
  client.setConfig({ baseURL: API_URL })

  const routes = new Map<string, Handler>(Object.entries({
    'GET /aisle-kinds': () => {
      return Response.json({ items: [{ code: 'produce', defaultStorageLocationCode: 'fridge', label: 'Fruits et légumes', rank: 10 }], nextCursor: null })
    },
    'GET /me/shopping-list': () => {
      return Response.json({ items: [leeks], stocked: [] })
    },
    'GET /storage-location-kinds': () => {
      return Response.json({
        items: [{ code: 'fridge', label: 'Frigo', rank: 10 }, { code: 'pantry', label: 'Placard', rank: 30 }],
        nextCursor: null,
      })
    },
    'GET /units': () => {
      return Response.json({ items: [{ abbreviation: '', code: 'piece', dimension: 'COUNT', label: 'pièce' }], nextCursor: null })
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

export { bodiesTo, LEEK_ID, leeks, LEMON_ID, MEAL_ID, noContent, refusal, SALT_ID, stubApi }
