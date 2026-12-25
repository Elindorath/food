import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_SETTINGS } from '@/account/settings'
import { storeSettings } from '@/account/stored-settings'
import { startOfWeek } from '@/components/planning/planning'
import { client } from '@/services/api/gen/.kubb/client'
import { fireEvent, screen, setOnline, waitFor } from '@/test-utilities'

import { renderNavigator } from '../render-navigator'

import { HomeRoute } from './home-route'

type Handler = (request: Request) => Promise<Response> | Response

const API_URL = 'https://api.test'
const IDEAS_ROUTE = 'GET /me/recipe-ideas'
const CREAM_ID = '019b0f7e-0000-7000-8000-0000000005a1'
const IDEA_ID = '019b0f7e-0000-7000-8000-0000000000b2'
const MEAL_ID = '019b0f7e-0000-7000-8000-0000000000d1'
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'

const today = Temporal.Now.plainDateISO()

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

const risotto = { id: MEAL_ID, date: today.toString(), recipe, recipeArchived: false, servings: 4, slot: 'DINNER' }

const batch = (id: string, name: string, bestBefore: Temporal.PlainDate) => {
  return { id, ingredientId: id, name, bestBefore: bestBefore.toString(), locationCode: 'fridge', quantity: 20, unitCode: 'cl' }
}

const emptyPage = () => {
  return page([])
}

const page = (items: unknown[]) => {
  return Response.json({ items, nextCursor: null })
}

const problemResponse = () => {
  return Response.json({ status: 500, title: 'Internal Server Error', type: 'about:blank' }, {
    headers: { 'Content-Type': 'application/problem+json' },
    status: 500,
  })
}

/** The requests sent so far to `METHOD /path`. */
const requestsTo = (fetchStub: ReturnType<typeof stubApi>, route: string) => {
  return fetchStub.mock.calls.flatMap(([request]) => {
    const { pathname } = new URL(request.url)

    return `${request.method} ${pathname}` === route ? [request] : []
  })
}

const shoppingItem = (ingredientId: string, status: string) => {
  return { ingredientId, name: ingredientId, added: null, aisleCode: 'produce', needs: [], quantity: 1, recipeNeeds: [], status, unitCode: null }
}

/** Points the client at `API_URL` and answers each request by `METHOD /path`; by default, a risotto tonight, cream to use tomorrow and a velouté as idea. */
const stubApi = (handlers: { [route: string]: Handler; } = {}) => {
  client.setConfig({ baseURL: API_URL })

  const routes = new Map<string, Handler>(Object.entries({
    'GET /me/meal-plan-entries': () => {
      return page([risotto])
    },
    'GET /me/recipes': () => {
      return page([recipe])
    },
    'GET /me/shopping-list': () => {
      return Response.json({ items: [shoppingItem('leek', 'TO_BUY'), shoppingItem('lemon', 'CHECKED')], stocked: [] })
    },
    'GET /me/staples': () => {
      return page([])
    },
    'GET /me/stock-items': () => {
      return page([batch(CREAM_ID, 'Crème fraîche', today.add({ days: 1 })), batch('later', 'Beurre', today.add({ days: 10 }))])
    },
    'GET /units': () => {
      return page([{ abbreviation: 'cl', code: 'cl', dimension: 'VOLUME', label: 'centilitre' }])
    },
    [IDEAS_ROUTE]: () => {
      return Response.json({ items: [{ ...recipe, id: IDEA_ID, title: 'Velouté' }] })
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

describe(HomeRoute, () => {
  it('should show tonight’s meal, the batches to use soon and what is left to buy', async () => {
    expect.assertions(5)

    const fetchStub = stubApi()

    await renderNavigator()

    await expect(screen.findByText('Risotto')).resolves.toBeOnTheScreen()
    expect(screen.getByText('Crème fraîche')).toBeOnTheScreen()
    expect(screen.queryByText('Beurre')).toBeNull()
    expect(screen.getByText('1 article à acheter')).toBeOnTheScreen()

    const { searchParams: searchParameters } = new URL(requestsTo(fetchStub, 'GET /me/meal-plan-entries')[0]?.url ?? API_URL)

    expect(searchParameters.get('from')).toBe(startOfWeek(today).toString())
  })

  it('should show the recipe ideas that suit the food preferences', async () => {
    expect.assertions(4)

    storeSettings({ ...DEFAULT_SETTINGS, diet: 'vegetarian', restrictions: ['glutenFree'] })

    const fetchStub = stubApi()

    await renderNavigator()

    await expect(screen.findByText('Velouté')).resolves.toBeOnTheScreen()

    const { searchParams: searchParameters } = new URL(requestsTo(fetchStub, IDEAS_ROUTE)[0]?.url ?? API_URL)

    expect(searchParameters.get('today')).toBe(today.toString())
    expect(searchParameters.get('diet')).toBe('VEGETARIAN')
    expect(searchParameters.getAll('excludedAllergens')).toStrictEqual(['GLUTEN'])
  })

  it('should read the recipe ideas again when coming back to the home', async () => {
    expect.assertions(2)

    const fetchStub = stubApi()

    await renderNavigator()
    await screen.findByText('Velouté')

    expect(requestsTo(fetchStub, IDEAS_ROUTE)).toHaveLength(1)

    await fireEvent.press(screen.getByRole('tab', { name: 'Stock' }))
    await fireEvent.press(screen.getByRole('tab', { name: 'Accueil' }))

    await waitFor(() => {
      expect(requestsTo(fetchStub, IDEAS_ROUTE)).toHaveLength(2)
    })
  })

  it('should hide the recipe ideas that could not be loaded, and keep the rest', async () => {
    expect.assertions(2)

    stubApi({ [IDEAS_ROUTE]: problemResponse })

    await renderNavigator()

    await expect(screen.findByText('Risotto')).resolves.toBeOnTheScreen()
    expect(screen.queryByText('Idées de recettes')).toBeNull()
  })

  it('should welcome a first launch, without recipe, meal or batch', async () => {
    expect.assertions(2)

    stubApi({ 'GET /me/meal-plan-entries': emptyPage, 'GET /me/recipes': emptyPage, 'GET /me/stock-items': emptyPage })

    await renderNavigator()

    await expect(screen.findByText('Bienvenue')).resolves.toBeOnTheScreen()
    expect(screen.queryByText('Aujourd’hui')).toBeNull()
  })

  it('should hide a section that could not be loaded, and keep the others', async () => {
    expect.assertions(3)

    stubApi({ 'GET /me/meal-plan-entries': problemResponse })

    await renderNavigator()

    await expect(screen.findByText('Crème fraîche')).resolves.toBeOnTheScreen()
    expect(screen.queryByText('Aujourd’hui')).toBeNull()
    expect(screen.queryByText('Bienvenue')).toBeNull()
  })

  it('should open the recipe of a meal', async () => {
    expect.assertions(1)

    const fetchStub = stubApi()

    await renderNavigator()
    await fireEvent.press(await screen.findByText('Risotto'))

    await waitFor(() => {
      expect(requestsTo(fetchStub, `GET /recipes/${RECIPE_ID}`)).toHaveLength(1)
    })
  })

  it('should open « Cuisiner avec ce que j’ai » in Search, with the batches to use soon checked', async () => {
    expect.assertions(1)

    stubApi()

    await renderNavigator()
    await fireEvent.press(await screen.findByText('Cuisiner avec ce que j’ai'))

    await expect(screen.findByRole('checkbox', { name: /Crème fraîche/u, checked: true })).resolves.toBeOnTheScreen()
  })

  it('should come back to « Mes recettes » from the search it opens', async () => {
    expect.assertions(1)

    stubApi()

    await renderNavigator()
    await fireEvent.press(await screen.findByText('Cuisiner avec ce que j’ai'))
    await fireEvent.press(await screen.findByLabelText('Retour'))

    await expect(screen.findByText('Mes recettes')).resolves.toBeOnTheScreen()
  })

  it('should fill the pressed slot from the search the planning opens, each time', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi({
      'GET /recipes': () => {
        return Response.json({ items: [{ ...recipe, id: IDEA_ID, missingIngredientCount: null, title: 'Curry' }], nextCursor: null, total: 1 })
      },
      // Refused, so that the planned « Curry » does not stay next to the one found.
      'POST /me/meal-plan-entries': () => {
        return problemResponse()
      },
    })

    const fill = async (slotLabel: string) => {
      await fireEvent.press(await screen.findByLabelText(slotLabel))
      await fireEvent(screen.getByPlaceholderText('Recette, ingrédient, catégorie'), 'submitEditing', { nativeEvent: { text: 'curry' } })
      await fireEvent.press(await screen.findByText('Curry'))
    }

    await renderNavigator()
    await fill('Ajouter un repas le midi')
    await fireEvent.press(screen.getByRole('tab', { name: 'Accueil' }))
    await fill('Ajouter un repas le soir')

    await waitFor(async () => {
      await expect(Promise.all(requestsTo(fetchStub, 'POST /me/meal-plan-entries').map(async (request): Promise<unknown> => {
        return request.clone().json()
      }))).resolves.toMatchObject([
        { recipeId: IDEA_ID, date: today.toString(), slot: 'LUNCH' },
        { recipeId: IDEA_ID, date: today.toString(), slot: 'DINNER' },
      ])
    })
  })

  it('should say in the planning that a slot cannot be filled offline', async () => {
    expect.assertions(1)

    stubApi()

    await renderNavigator()
    await screen.findByText('Risotto')
    await setOnline(false)
    await fireEvent.press(screen.getByLabelText('Ajouter un repas le midi'))

    await expect(screen.findByText('Indisponible hors ligne')).resolves.toBeOnTheScreen()
  })

  it('should remove a meal from its sheet', async () => {
    expect.assertions(1)

    const fetchStub = stubApi({
      [`DELETE /me/meal-plan-entries/${MEAL_ID}`]: () => {
        return new Response(null, { status: 204 })
      },
    })

    await renderNavigator()
    await fireEvent.press(await screen.findByLabelText('Actions sur Risotto'))
    await fireEvent.press(screen.getByText('Retirer du planning'))

    await waitFor(() => {
      expect(requestsTo(fetchStub, `DELETE /me/meal-plan-entries/${MEAL_ID}`)).toHaveLength(1)
    })
  })

  it('should keep showing what it read once offline, with the meals read-only', async () => {
    expect.assertions(3)

    stubApi()

    await renderNavigator()
    await screen.findByText('Risotto')
    await setOnline(false)

    expect(screen.getByText(/^Hors ligne · données du/u)).toBeOnTheScreen()

    await fireEvent.press(screen.getByLabelText('Actions sur Risotto'))

    expect(screen.getByText('Indisponible hors ligne')).toBeOnTheScreen()
    expect(screen.queryByText('Retirer du planning')).toBeNull()
  })

  it('should show an error offline when it never read anything', async () => {
    expect.assertions(1)

    stubApi()

    await setOnline(false)
    await renderNavigator()

    expect(screen.getByText('Impossible de charger l’accueil')).toBeOnTheScreen()
  })
})
