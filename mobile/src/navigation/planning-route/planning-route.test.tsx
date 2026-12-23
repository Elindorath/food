import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_SETTINGS } from '@/account/settings'
import { storeSettings } from '@/account/stored-settings'
import { client } from '@/services/api/gen/.kubb/client'
import { fireEvent, screen, setOnline, waitFor, within } from '@/test-utilities'

import { renderNavigator } from '../render-navigator'

import { PlanningRoute } from './planning-route'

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

describe(PlanningRoute, () => {
  it('should show the meals of the week of its parameter', async () => {
    expect.assertions(3)

    const fetchStub = stubApi()

    await renderPlanning()

    await expect(screen.findByText('4 portions · 40 min')).resolves.toBeOnTheScreen()
    expect(screen.getByText('Risotto')).toBeOnTheScreen()

    const { searchParams: searchParameters } = new URL(requestsTo(fetchStub, 'GET /me/meal-plan-entries')[0]?.url ?? API_URL)

    expect(Object.fromEntries(searchParameters)).toStrictEqual({ from: '2099-01-05', limit: '100', to: '2099-01-11' })
  })

  it('should mark a meal whose recipe was deleted, without a way to open it', async () => {
    expect.assertions(2)

    stubApi({
      'GET /me/meal-plan-entries': () => {
        return Response.json({ items: [{ ...risotto, recipeArchived: true }], nextCursor: null })
      },
    })

    await renderPlanning()
    await fireEvent.press(await screen.findByLabelText('Actions sur Risotto'))

    expect(screen.getByText('Recette archivée · 4 portions')).toBeOnTheScreen()
    expect(screen.queryByText('Ouvrir la recette')).toBeNull()
  })

  it('should send a change of servings with the time it was made', async () => {
    expect.assertions(3)

    const fetchStub = stubApi({
      [`PATCH /me/meal-plan-entries/${MEAL_ID}`]: () => {
        return Response.json({ ...risotto, servings: 5 })
      },
    })

    await renderPlanning()
    await fireEvent.press(await screen.findByLabelText('Actions sur Risotto'))
    await fireEvent.press(screen.getByLabelText('Augmenter'))

    await waitFor(() => {
      expect(requestsTo(fetchStub, `PATCH /me/meal-plan-entries/${MEAL_ID}`)).toHaveLength(1)
    })

    const body: unknown = await requestsTo(fetchStub, `PATCH /me/meal-plan-entries/${MEAL_ID}`)[0]?.json()

    expect(body).toMatchObject({ servings: 5 })
    expect(body).toHaveProperty('changedAt')
  })

  it('should plan a removed meal again, as a new meal, on « Annuler »', async () => {
    expect.assertions(3)

    const fetchStub = stubApi({
      [`DELETE /me/meal-plan-entries/${MEAL_ID}`]: () => {
        return new Response(null, { status: 204 })
      },
      'POST /me/meal-plan-entries': () => {
        return Response.json(risotto, { status: 201 })
      },
    })

    await renderPlanning()
    await fireEvent.press(await screen.findByLabelText('Actions sur Risotto'))
    await fireEvent.press(screen.getByText('Retirer du planning'))
    await fireEvent.press(within(await screen.findByTestId('removed-toast')).getByText('Annuler'))

    await waitFor(() => {
      expect(requestsTo(fetchStub, 'POST /me/meal-plan-entries')).toHaveLength(1)
    })

    const body: unknown = await requestsTo(fetchStub, 'POST /me/meal-plan-entries')[0]?.json()

    expect(body).toMatchObject({ recipeId: RECIPE_ID, date: '2099-01-08', servings: 4, slot: 'DINNER' })
    expect(body).not.toHaveProperty('id', MEAL_ID)
  })

  it('should put a meal back and say so when its removal fails', async () => {
    expect.assertions(2)

    stubApi({ [`DELETE /me/meal-plan-entries/${MEAL_ID}`]: problemResponse })

    await renderPlanning()
    await fireEvent.press(await screen.findByLabelText('Actions sur Risotto'))
    await fireEvent.press(screen.getByText('Retirer du planning'))

    await expect(screen.findByText("Le planning n'a pas pu être modifié. Vérifiez la connexion et réessayez.")).resolves.toBeOnTheScreen()
    expect(screen.getByLabelText('Actions sur Risotto')).toBeOnTheScreen()
  })

  it('should search the typed text within the food preferences, all applied again once a slot opens again', async () => {
    expect.assertions(4)

    storeSettings({ ...DEFAULT_SETTINGS, diet: 'vegetarian' })

    const fetchStub = stubApi({
      'GET /recipes': () => {
        return Response.json({ items: [{ ...recipe, missingIngredientCount: null }], nextCursor: null, total: 1 })
      },
    })

    const searchRisotto = async () => {
      const [slot] = await screen.findAllByLabelText('Ajouter un repas le midi')

      await fireEvent.press(slot)
      await fireEvent.changeText(screen.getByPlaceholderText('Recette, ingrédient, catégorie'), 'risotto')
      await fireEvent(screen.getByPlaceholderText('Recette, ingrédient, catégorie'), 'submitEditing', { nativeEvent: { text: 'risotto' } })
    }

    await renderPlanning()
    await searchRisotto()

    await expect(screen.findByText('1 recette · selon vos préférences')).resolves.toBeOnTheScreen()

    const [firstSearch] = requestsTo(fetchStub, 'GET /recipes')

    expect(firstSearch.url).toContain('diet=VEGETARIAN')

    await fireEvent.press(screen.getByLabelText('Retirer Végétarien'))

    await expect(screen.findByText('1 recette')).resolves.toBeOnTheScreen()

    await searchRisotto()

    await expect(screen.findByText('1 recette · selon vos préférences')).resolves.toBeOnTheScreen()
  })

  it('should show the Filtres panel in the sheet of the slot, then its results once applied', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi({
      'GET /me/meal-plan-entries': () => {
        return Response.json({ items: [], nextCursor: null })
      },
      'GET /recipes': () => {
        return Response.json({ items: [{ ...recipe, missingIngredientCount: null }], nextCursor: null, total: 1 })
      },
    })

    await renderPlanning()

    const [slot] = await screen.findAllByLabelText('Ajouter un repas le midi')

    await fireEvent.press(slot)
    await fireEvent.press(screen.getByRole('button', { name: 'Filtres' }))
    await fireEvent.press(await screen.findByText('Dessert'))
    await fireEvent.press(await screen.findByText('Afficher 1 recette'))

    await expect(screen.findByText(recipe.title)).resolves.toBeOnTheScreen()
    expect(requestsTo(fetchStub, 'GET /recipes').at(-1)?.url).toContain('dishTypeCodes=DESSERT')
    expect(screen.getByLabelText('Retirer Dessert')).toBeOnTheScreen()
  })

  it('should record the text of the search a recipe is planned from', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi({
      'GET /recipes': () => {
        return Response.json({ items: [{ ...recipe, missingIngredientCount: null }], nextCursor: null, total: 1 })
      },
      'POST /me/meal-plan-entries': () => {
        return Response.json(risotto, { status: 201 })
      },
      'POST /me/recent-searches': () => {
        return Response.json({ queries: ['risotto'] })
      },
    })

    await renderPlanning()

    const [slot] = await screen.findAllByLabelText('Ajouter un repas le midi')

    await fireEvent.press(slot)
    await fireEvent.changeText(screen.getByPlaceholderText('Recette, ingrédient, catégorie'), 'risotto')
    await fireEvent(screen.getByPlaceholderText('Recette, ingrédient, catégorie'), 'submitEditing', { nativeEvent: { text: 'risotto' } })
    await screen.findByText('1 recette')

    // The week shows the risotto planned on Thursday too, before the result.
    const [, result] = screen.getAllByText(recipe.title)

    await fireEvent.press(result)

    // Once by the search key, once by the recipe planned.
    await waitFor(() => {
      expect(requestsTo(fetchStub, 'POST /me/recent-searches')).toHaveLength(2)
    })

    await expect(requestsTo(fetchStub, 'POST /me/recent-searches')[1]?.json()).resolves.toStrictEqual({ query: 'risotto' })
  })

  it('should plan a suggested recipe, without recording the text typed', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi({
      'GET /search-suggestions': () => {
        return Response.json({ ingredients: [], recipes: [{ id: RECIPE_ID, title: 'Risotto' }] })
      },
      'POST /me/meal-plan-entries': () => {
        return Response.json(risotto, { status: 201 })
      },
    })

    await renderPlanning()

    const [slot] = await screen.findAllByLabelText('Ajouter un repas le midi')

    await fireEvent.press(slot)
    await fireEvent.changeText(screen.getByPlaceholderText('Recette, ingrédient, catégorie'), 'ris')
    await fireEvent.press(await screen.findByRole('button', { name: 'Risotto' }))

    await waitFor(() => {
      expect(requestsTo(fetchStub, 'POST /me/meal-plan-entries')).toHaveLength(1)
    })

    await expect(requestsTo(fetchStub, 'POST /me/meal-plan-entries')[0]?.json()).resolves.toMatchObject({ recipeId: RECIPE_ID })
    expect(requestsTo(fetchStub, 'GET /recipes')).toStrictEqual([])
    expect(requestsTo(fetchStub, 'POST /me/recent-searches')).toStrictEqual([])
  })

  it('should search the dish type of a tile pressed in the sheet of the slot', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi({
      'GET /recipes': () => {
        return Response.json({ items: [{ ...recipe, missingIngredientCount: null }], nextCursor: null, total: 1 })
      },
    })

    await renderPlanning()

    const [slot] = await screen.findAllByLabelText('Ajouter un repas le midi')

    await fireEvent.press(slot)
    await fireEvent.press(await screen.findByRole('button', { name: 'Dessert' }))

    await expect(screen.findByText('1 recette')).resolves.toBeOnTheScreen()
    expect(requestsTo(fetchStub, 'GET /recipes').at(-1)?.url).toContain('dishTypeCodes=DESSERT')
    expect(screen.getByLabelText('Retirer Dessert')).toBeOnTheScreen()
  })

  it('should keep showing the week it read once offline, read-only', async () => {
    expect.assertions(2)

    stubApi()

    await renderPlanning()
    await screen.findByText('Risotto')
    await setOnline(false)

    expect(screen.getByText(/^Hors ligne · planning du/u)).toBeOnTheScreen()

    await fireEvent.press(screen.getAllByLabelText('Ajouter un repas le midi')[0])

    expect(screen.getByText('Indisponible hors ligne')).toBeOnTheScreen()
  })

  it('should come back offline from a week it never read', async () => {
    expect.assertions(2)

    stubApi()

    await renderPlanning()
    await screen.findByText('Risotto')
    await setOnline(false)
    await fireEvent.press(screen.getByLabelText('Semaine suivante'))

    expect(screen.getByText('Impossible de charger le planning')).toBeOnTheScreen()

    await fireEvent.press(screen.getByLabelText('Semaine précédente'))

    expect(screen.getByText('Risotto')).toBeOnTheScreen()
  })

  it('should show the search of a slot as unavailable when the network drops', async () => {
    expect.assertions(1)

    stubApi()

    await renderPlanning()

    const [slot] = await screen.findAllByLabelText('Ajouter un repas le midi')

    await fireEvent.press(slot)
    await setOnline(false)
    await fireEvent.press(await screen.findByRole('button', { name: 'Dessert' }))

    await expect(screen.findByText('Recherche indisponible')).resolves.toBeOnTheScreen()
  })
})
