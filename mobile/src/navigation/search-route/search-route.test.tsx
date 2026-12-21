import { describe, expect, it, vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'
import { fireEvent, screen, waitFor } from '@/test-utilities'

import { renderNavigator, tabState } from '../render-navigator'

type Handler = (request: Request) => Promise<Response> | Response

const API_URL = 'https://api.test'
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'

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

const renderSearch = async () => {
  await renderNavigator({ initialState: tabState('recipes', 'recipeList', 'search') })
}

/** The query of each `GET /recipes` sent so far. */
const searchesOf = (fetchStub: ReturnType<typeof stubApi>) => {
  return fetchStub.mock.calls.flatMap(([request]) => {
    const url = new URL(request.url)

    return url.pathname === '/recipes' ? [Object.fromEntries(url.searchParams)] : []
  })
}

/** Points the client at `API_URL` and answers each request by `METHOD /path`; by default, one search result. */
const stubApi = (handlers: { [route: string]: Handler; } = {}) => {
  client.setConfig({ baseURL: API_URL })

  const routes = new Map<string, Handler>(Object.entries({
    'GET /me/recipes': () => {
      return Response.json({ items: [], nextCursor: null })
    },
    'GET /recipes': () => {
      return Response.json(searchPage)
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
  await fireEvent.changeText(screen.getByPlaceholderText('Recette, ingrédient, catégorie'), text)
}

describe('SearchRoute', () => {
  it('should search the typed text once typing pauses', async () => {
    expect.assertions(3)

    const fetchStub = stubApi()

    await renderSearch()
    await type('  carbonara ')

    await expect(screen.findByText('Spaghetti carbonara')).resolves.toBeOnTheScreen()
    expect(screen.getByText('1 recette')).toBeOnTheScreen()
    expect(searchesOf(fetchStub)).toStrictEqual([{ q: 'carbonara', sort: 'RELEVANCE' }])
  })

  it('should search again in the order chosen in the sort sheet', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi()

    await renderSearch()
    await type('carbonara')
    await fireEvent.press(await screen.findByLabelText('Trier par Pertinence'))
    await fireEvent.press(screen.getByText('Plus rapides'))

    await waitFor(() => {
      expect(searchesOf(fetchStub)).toContainEqual({ q: 'carbonara', sort: 'DURATION' })
    })
  })

  it('should show the home again once the text is cleared', async () => {
    expect.assertions(1)

    stubApi()

    await renderSearch()
    await type('carbonara')
    await screen.findByText('Spaghetti carbonara')
    await type('')

    expect(screen.queryByText('Spaghetti carbonara')).toBeNull()
  })

  it('should open the detail of the recipe pressed', async () => {
    expect.assertions(1)

    const fetchStub = stubApi()

    await renderSearch()
    await type('carbonara')
    await fireEvent.press(await screen.findByText('Spaghetti carbonara'))

    expect(fetchStub.mock.calls.map(([request]) => {
      return request.url
    })).toContain(`${API_URL}/recipes/${RECIPE_ID}`)
  })

  it('should show the error state on a failed search, and the results once a retry succeeds', async () => {
    expect.assertions(1)

    let searchCount = 0

    stubApi({
      'GET /recipes': () => {
        searchCount += 1

        return searchCount === 1 ? problemResponse() : Response.json(searchPage)
      },
    })

    await renderSearch()
    await type('carbonara')
    await fireEvent.press(await screen.findByText('Réessayer'))

    await expect(screen.findByText('Spaghetti carbonara')).resolves.toBeOnTheScreen()
  })
})
