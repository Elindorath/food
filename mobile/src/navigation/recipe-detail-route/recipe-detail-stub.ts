import { vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'

import { createQueryClient, renderNavigator } from '../render-navigator'

import { forgetRecipeServings } from './recipe-servings'

type Handler = (request: Request) => Promise<Response> | Response

const API_URL = 'https://api.test'
const HTTP_CREATED = 201
const HTTP_NO_CONTENT = 204
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const FLOUR_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const EGG_ID = '019b0f7e-0000-7000-8000-0000000000c2'
const AUTHOR_ID = '019b0f7e-0000-7000-8000-0000000000a1'

/** A recipe of `AUTHOR_ID` for 4, with flour and eggs. */
const recipe = {
  authorId: AUTHOR_ID,
  id: RECIPE_ID,
  photoId: null,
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

/** The checks, servings or time a request sent. */
const bodyOf = async (request: Request): Promise<{ [key: string]: unknown; }> => {
  const body: unknown = await request.clone().json()

  return (typeof body === 'object' && body !== null) ? { ...body } : {}
}

const notFoundResponse = () => {
  return Response.json({ status: 404, title: 'Not Found', type: 'about:blank' }, {
    headers: { 'Content-Type': 'application/problem+json' },
    status: 404,
  })
}

const NO_RATING = { ratingAverage: null, ratingCount: 0, remark: null, value: null }

/** The rating as the API answers what `request` sent: the average of the caller's rating alone. */
const ratingResponse = async (request: Request) => {
  const { remark = null, value = null } = await bodyOf(request)

  return Response.json({ recipeId: RECIPE_ID, ratingAverage: value, ratingCount: value === null ? 0 : 1, remark, value })
}

const recipeResponse = () => {
  return Response.json(recipe, { headers: [['ETag', '"1"']] })
}

/** Opens the detail of `RECIPE_ID` over the tabs, in an app just started: no servings chosen yet. */
const renderDetail = async (queryClient = createQueryClient()) => {
  forgetRecipeServings()
  await renderNavigator({ initialState: { routes: [{ name: 'tabs' }, { name: 'recipeDetail', params: { recipeId: RECIPE_ID } }] }, queryClient })
}

const SESSION_PATH = /\/cooking-sessions\/(?<id>[^/]+)/u

/** The session the API returns for what `request` sent, to the session in its path or in its body. */
const sessionResponse = async (request: Request, init?: ResponseInit) => {
  const { id = SESSION_PATH.exec(request.url)?.groups?.id, ...body } = await bodyOf(request)

  return Response.json(
    { id, recipeId: RECIPE_ID, abandonedAt: null, checkedIngredientIds: [], checkedStepPositions: [], finishedAt: null, recipeVersion: 1, servings: recipe.servings, ...body },
    init,
  )
}

/** No rating; its writes succeed. */
const ratingRoutes: { [route: string]: Handler; } = {
  [`GET /me/recipes/${RECIPE_ID}/rating`]: () => {
    return Response.json({ ...NO_RATING, recipeId: RECIPE_ID })
  },
  [`PUT /me/recipes/${RECIPE_ID}/rating`]: async (request) => {
    return ratingResponse(request)
  },
}

/** No session in progress; its writes succeed. */
const cookingSessionRoutes: { [route: string]: Handler; } = {
  [`GET /me/recipes/${RECIPE_ID}/cooking-session`]: () => {
    return notFoundResponse()
  },
  'DELETE /me/cooking-sessions/:id': () => {
    return new Response(null, { status: HTTP_NO_CONTENT })
  },
  'POST /me/cooking-sessions': async (request) => {
    return sessionResponse(request, { status: HTTP_CREATED })
  },
  'PUT /me/cooking-sessions/:id/finished': async (request) => {
    return sessionResponse(request)
  },
  'PUT /me/cooking-sessions/:id/progress': async (request) => {
    return sessionResponse(request)
  },
}

/**
 * Points the client at `API_URL` and answers each request by `METHOD /path`, each id matching `:id`; by default, the
 * recipe of the caller, its references, a stock without its ingredients, no planned meal, no rating, and no cooking
 * session in progress; writes succeed.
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
    'GET /me/meal-plan-entries': () => {
      return Response.json({ items: [], nextCursor: null })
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
    ...cookingSessionRoutes,
    ...ratingRoutes,
    ...handlers,
  }))
  const fetchStub = vi.fn<(request: Request) => Promise<Response>>(async (request) => {
    const { pathname } = new URL(request.url)
    const route = `${request.method} ${pathname}`
    const handler = routes.get(route) ?? routes.get(route.replaceAll(/[\da-f-]{36}/gu, ':id'))

    if (handler === undefined) {
      throw new Error(`Unexpected ${request.method} ${request.url}`)
    }

    return handler(request)
  })

  vi.stubGlobal('fetch', fetchStub)

  return fetchStub
}

export { API_URL, AUTHOR_ID, EGG_ID, FLOUR_ID, notFoundResponse, recipe, RECIPE_ID, recipeResponse, renderDetail, stubApi }
