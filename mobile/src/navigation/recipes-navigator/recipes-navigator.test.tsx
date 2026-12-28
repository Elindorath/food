import { describe, expect, it, vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'
import { fireEvent, screen, setOnline, waitFor } from '@/test-utilities'

import { RECIPE_ID, stubApi } from '../recipe-detail-route/recipe-detail-stub'
import { renderNavigator, tabState } from '../render-navigator'

const API_URL = 'https://api.test'
const page = {
  items: [{
    id: '019b0f7e-0000-7000-8000-00000000000a',
    cookDuration: 'PT1H',
    difficulty: 2,
    photoUrl: null,
    prepDuration: 'PT20M',
    ratingAverage: null,
    ratingCount: 0,
    title: 'Tarte aux poireaux',
  }],
  nextCursor: null,
}

/** A page of recipes, or no recent search and no dish type for the home of Search. */
const pageOrRecentSearches = (request: Request) => {
  if (request.url.endsWith('/me/recent-searches')) {
    return Response.json({ queries: [] })
  }

  return Response.json(request.url.includes('/dish-types') ? { items: [], nextCursor: null } : page)
}

const problemResponse = () => {
  return Response.json({ status: 500, title: 'Internal Server Error', type: 'about:blank' }, {
    headers: { 'Content-Type': 'application/problem+json' },
    status: 500,
  })
}

const renderRecipeList = async () => {
  await renderNavigator({ initialState: tabState('recipes') })
}

/** Points the client at `API_URL` and answers each request with the next response, the last one repeated. */
const stubFetch = (...responses: Array<(request: Request) => Promise<Response> | Response>) => {
  client.setConfig({ baseURL: API_URL })

  let callCount = 0

  const fetchStub = vi.fn<(request: Request) => Promise<Response | undefined>>(async (request) => {
    callCount += 1

    return responses[Math.min(callCount, responses.length) - 1]?.(request)
  })

  vi.stubGlobal('fetch', fetchStub)

  return fetchStub
}

/** Lists the crêpes of the detail tests, and answers what their detail reads. */
const stubRecipeApi = () => {
  return stubApi({
    'GET /me/recipes': () => {
      return Response.json({ items: [{ ...page.items[0], id: RECIPE_ID, title: 'Crêpes' }], nextCursor: null })
    },
  })
}

describe('RecipesNavigator', () => {
  it('should list the recipes of GET /me/recipes', async () => {
    expect.assertions(2)

    const fetchStub = stubFetch(() => {
      return Response.json(page)
    })

    await renderRecipeList()

    await expect(screen.findByText('Tarte aux poireaux')).resolves.toBeOnTheScreen()
    expect(fetchStub.mock.calls[0]?.[0].url).toBe(`${API_URL}/me/recipes`)
  })

  it('should show neither recipes nor a message while loading', async () => {
    expect.assertions(3)

    const pending = Promise.withResolvers<Response>()

    stubFetch(async () => {
      return pending.promise
    })

    await renderRecipeList()

    expect(screen.queryByText('Tarte aux poireaux')).toBeNull()
    expect(screen.queryByText('Aucune recette')).toBeNull()
    expect(screen.queryByText('Impossible de charger vos recettes')).toBeNull()
  })

  it('should show the empty state without recipes', async () => {
    expect.assertions(1)

    stubFetch(() => {
      return Response.json({ items: [], nextCursor: null })
    })

    await renderRecipeList()

    await expect(screen.findByText('Aucune recette')).resolves.toBeOnTheScreen()
  })

  it('should show the error state on a failed request, and list the recipes once a retry succeeds', async () => {
    expect.assertions(1)

    stubFetch(problemResponse, () => {
      return Response.json(page)
    })

    await renderRecipeList()
    await fireEvent.press(await screen.findByText('Réessayer'))

    await expect(screen.findByText('Tarte aux poireaux')).resolves.toBeOnTheScreen()
  })

  it('should open Search from the search bar of Mes recettes', async () => {
    expect.assertions(1)

    stubFetch(pageOrRecentSearches)

    await renderRecipeList()
    await fireEvent(screen.getByPlaceholderText('Rechercher une recette'), 'focus')

    expect(screen.getByLabelText('Retour')).toBeVisible()
  })

  it('should open the recipe form from the add button', async () => {
    expect.assertions(1)

    stubFetch(() => {
      return Response.json(page)
    })

    await renderRecipeList()
    await fireEvent.press(screen.getByLabelText('Ajouter une recette'))

    expect(screen.getByPlaceholderText('Ex. Cookies aux pépites de chocolat')).toBeVisible()
  })

  it('should open the detail of the recipe pressed', async () => {
    expect.assertions(2)

    const pending = Promise.withResolvers<Response>()
    const fetchStub = stubFetch(() => {
      return Response.json(page)
    }, async () => {
      return pending.promise
    })

    await renderRecipeList()
    await fireEvent.press(await screen.findByText('Tarte aux poireaux'))

    expect(screen.getByLabelText('Retour')).toBeVisible()
    expect(fetchStub.mock.calls.map(([request]) => {
      return request.url
    })).toContain(`${API_URL}/recipes/${page.items[0]?.id}`)
  })

  it('should go back from Search', async () => {
    expect.assertions(1)

    stubFetch(pageOrRecentSearches)

    await renderNavigator({ initialState: tabState('recipes', 'recipeList', 'search') })
    await fireEvent.press(screen.getByLabelText('Retour'))

    expect(screen.getByPlaceholderText('Rechercher une recette')).toBeVisible()
  })

  it('should open offline a recipe never opened before, and not add one', async () => {
    expect.hasAssertions()

    const fetchStub = stubRecipeApi()

    await renderRecipeList()
    await screen.findByText('Crêpes')
    await waitFor(() => {
      expect(fetchStub.mock.calls.some(([request]) => {
        return request.url.startsWith(`${API_URL}/ingredients?`)
      })).toBe(true)
    })
    await setOnline(false)

    expect(screen.getByText('Hors ligne')).toBeOnTheScreen()

    await fireEvent.press(screen.getByLabelText('Ajouter une recette'))

    expect(screen.getByText('Indisponible hors ligne')).toBeOnTheScreen()

    await fireEvent.press(screen.getByText('Crêpes'))

    await expect(screen.findByText('Farine')).resolves.toBeOnTheScreen()
  })

  it('should show an error offline when it never read the recipes', async () => {
    expect.assertions(1)

    stubRecipeApi()

    await setOnline(false)
    await renderRecipeList()

    expect(screen.getByText('Impossible de charger vos recettes')).toBeOnTheScreen()
  })
})
