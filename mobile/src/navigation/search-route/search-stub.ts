import { vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'
import { fireEvent, screen } from '@/test-utilities'

import { renderNavigator, tabState } from '../render-navigator'

type Handler = (request: Request) => Promise<Response> | Response

const API_URL = 'https://api.test'
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const CREAM_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const BUTTER_ID = '019b0f7e-0000-7000-8000-0000000000c2'
const MILK_ID = '019b0f7e-0000-7000-8000-0000000000c3'
const SEARCH_PLACEHOLDER = 'Recette, ingrédient, catégorie'

const today = Temporal.Now.plainDateISO()

const batch = (ingredientId: string, name: string, bestBefore: Temporal.PlainDate) => {
  return { id: ingredientId, ingredientId, name, bestBefore: bestBefore.toString(), locationCode: 'fridge', quantity: 20, unitCode: 'cl' }
}

const searchPage = {
  items: [{
    id: RECIPE_ID,
    cookDuration: 'PT10M',
    difficulty: 1,
    photoUrl: null,
    prepDuration: 'PT15M',
    ratingAverage: null,
    ratingCount: 0,
    title: 'Spaghetti carbonara',
  }],
  nextCursor: null,
  total: 1,
}

const problemResponse = () => {
  return Response.json({ status: 500, title: 'Internal Server Error', type: 'about:blank' }, {
    headers: { 'Content-Type': 'application/problem+json' },
    status: 500,
  })
}

/** The bodies of the `POST /me/recent-searches` sent so far. */
const recentSearchesSent = async (fetchStub: ReturnType<typeof stubApi>) => {
  return Promise.all(fetchStub.mock.calls.flatMap(([request]) => {
    const { pathname } = new URL(request.url)
    const isRecording = request.method === 'POST' && pathname === '/me/recent-searches'

    return isRecording ? [request.clone().json()] : []
  }))
}

/** Search as opened from « Cuisiner avec ce que j'ai » on the home or the stock. */
const renderChoosing = async () => {
  await renderNavigator({
    initialState: {
      routes: [{
        name: 'tabs',
        state: {
          routes: [{
            name: 'recipes',
            state: { routes: [{ name: 'recipeList' }, { name: 'search', params: { chooseIngredients: true } }] },
          }],
        },
      }],
    },
  })
}

const renderSearch = async () => {
  await renderNavigator({ initialState: tabState('recipes', 'recipeList', 'search') })
}

/** Types `text`, then presses the search key. */
const search = async (text: string) => {
  await type(text)
  await fireEvent(screen.getByPlaceholderText(SEARCH_PLACEHOLDER), 'submitEditing', { nativeEvent: { text } })
}

/** The query of each `GET /recipes` sent so far. */
const searchesOf = (fetchStub: ReturnType<typeof stubApi>) => {
  return fetchStub.mock.calls.flatMap(([request]) => {
    const url = new URL(request.url)

    return url.pathname === '/recipes'
      ? [Object.fromEntries([...new Set(url.searchParams.keys())].map((key) => {
          const values = url.searchParams.getAll(key)

          return [key, values.length === 1 ? values[0] : values]
        }))]
      : []
  })
}

/** Points the client at `API_URL` and answers each request by `METHOD /path`; by default, one search result. */
const stubApi = (handlers: { [route: string]: Handler; } = {}) => {
  client.setConfig({ baseURL: API_URL })

  const routes = new Map<string, Handler>(Object.entries({
    'GET /dish-types': () => {
      return Response.json({ items: [{ code: 'MAIN', imageUrl: null, label: 'Plat', rank: 20 }, { code: 'DESSERT', imageUrl: null, label: 'Dessert', rank: 30 }], nextCursor: null })
    },
    'GET /me/recent-searches': () => {
      return Response.json({ queries: [] })
    },
    'GET /me/recipes': () => {
      return Response.json({ items: [], nextCursor: null })
    },
    'GET /me/staples': () => {
      return Response.json({ items: [], nextCursor: null })
    },
    'GET /me/stock-items': () => {
      return Response.json({
        items: [batch(CREAM_ID, 'Crème fraîche', today.add({ days: 1 })), batch(BUTTER_ID, 'Beurre', today.add({ days: 10 }))],
        nextCursor: null,
      })
    },
    'GET /recipes': () => {
      return Response.json(searchPage)
    },
    'GET /search-suggestions': () => {
      return Response.json({ ingredients: [], recipes: [] })
    },
    'GET /units': () => {
      return Response.json({ items: [{ abbreviation: 'cl', code: 'cl', dimension: 'VOLUME', label: 'centilitre' }], nextCursor: null })
    },
    'POST /me/recent-searches': () => {
      return Response.json({ queries: [] })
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

const type = async (text: string) => {
  await fireEvent.changeText(screen.getByPlaceholderText(SEARCH_PLACEHOLDER), text)
}

export {
  API_URL,
  batch,
  BUTTER_ID,
  CREAM_ID,
  MILK_ID,
  problemResponse,
  recentSearchesSent,
  RECIPE_ID,
  renderChoosing,
  renderSearch,
  search,
  searchesOf,
  searchPage,
  stubApi,
  today,
  type,
}
