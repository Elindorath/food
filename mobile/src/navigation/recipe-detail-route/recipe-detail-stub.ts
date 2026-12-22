import { vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'

import { createQueryClient, renderNavigator } from '../render-navigator'

type Handler = (request: Request) => Promise<Response> | Response

const API_URL = 'https://api.test'
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const FLOUR_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const EGG_ID = '019b0f7e-0000-7000-8000-0000000000c2'
const AUTHOR_ID = '019b0f7e-0000-7000-8000-0000000000a1'

/** A recipe of `AUTHOR_ID` for 4, with flour and eggs. */
const recipe = {
  authorId: AUTHOR_ID,
  id: RECIPE_ID,
  cookDuration: 'PT10M',
  description: null,
  difficulty: 2,
  dishTypeCode: 'DESSERT',
  ingredients: [{ ingredientId: FLOUR_ID, quantity: 250, unitCode: 'g' }, { ingredientId: EGG_ID, quantity: 3, unitCode: 'piece' }],
  photoUrl: null,
  prepDuration: 'PT15M',
  servings: 4,
  steps: [{ duration: null, instruction: 'Mélanger la farine et les œufs.' }],
  title: 'Crêpes',
}

const notFoundResponse = () => {
  return Response.json({ status: 404, title: 'Not Found', type: 'about:blank' }, {
    headers: { 'Content-Type': 'application/problem+json' },
    status: 404,
  })
}

const recipeResponse = () => {
  return Response.json(recipe, { headers: [['ETag', '"1"']] })
}

/** Opens the detail of `RECIPE_ID` over the tabs. */
const renderDetail = async (queryClient = createQueryClient()) => {
  await renderNavigator({ initialState: { routes: [{ name: 'tabs' }, { name: 'recipeDetail', params: { recipeId: RECIPE_ID } }] }, queryClient })
}

/**
 * Points the client at `API_URL` and answers each request by `METHOD /path`, a trailing id matching `:id`; by default, the
 * recipe of the caller, its references, and a stock without its ingredients.
 */
const stubApi = (handlers: { [route: string]: Handler; } = {}) => {
  client.setConfig({ baseURL: API_URL })

  const routes = new Map<string, Handler>(Object.entries({
    [`GET /me/recipe-stock/${RECIPE_ID}`]: () => {
      return Response.json({ items: [] })
    },
    [`GET /recipes/${RECIPE_ID}`]: () => {
      return recipeResponse()
    },
    'GET /dish-types': () => {
      return Response.json({ items: [{ code: 'DESSERT', imageUrl: null, label: 'Dessert', rank: 30 }], nextCursor: null })
    },
    'GET /ingredients': () => {
      return Response.json({
        items: [{ id: FLOUR_ID, name: 'Farine', defaultUnitCode: 'g' }, { id: EGG_ID, name: 'Œuf', defaultUnitCode: 'piece' }],
        nextCursor: null,
      })
    },
    'GET /me': () => {
      return Response.json({ id: AUTHOR_ID })
    },
    'GET /me/recipes': () => {
      return Response.json({ items: [], nextCursor: null })
    },
    'GET /units': () => {
      return Response.json({
        items: [{ abbreviation: 'g', code: 'g', dimension: 'MASS', label: 'gramme' }, { abbreviation: '', code: 'piece', dimension: 'COUNT', label: 'pièce' }],
        nextCursor: null,
      })
    },
    ...handlers,
  }))
  const fetchStub = vi.fn<(request: Request) => Promise<Response>>(async (request) => {
    const { pathname } = new URL(request.url)
    const route = `${request.method} ${pathname}`
    const handler = routes.get(route) ?? routes.get(route.replace(/[\da-f-]{36}$/u, ':id'))

    if (handler === undefined) {
      throw new Error(`Unexpected ${request.method} ${request.url}`)
    }

    return handler(request)
  })

  vi.stubGlobal('fetch', fetchStub)

  return fetchStub
}

export { API_URL, AUTHOR_ID, EGG_ID, FLOUR_ID, notFoundResponse, recipe, RECIPE_ID, recipeResponse, renderDetail, stubApi }
