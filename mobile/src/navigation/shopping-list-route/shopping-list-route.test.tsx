import { describe, expect, it, vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'
import { fireEvent, screen, waitFor, within } from '@/test-utilities'

import { renderNavigator, tabState } from '../render-navigator'

import { ShoppingListRoute } from './shopping-list-route'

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

const problemResponse = () => {
  return Response.json({ status: 500, title: 'Internal Server Error', type: 'about:blank' }, {
    headers: { 'Content-Type': 'application/problem+json' },
    status: 500,
  })
}

const renderRoute = async () => {
  await renderNavigator({ initialState: tabState('shoppingList') })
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

describe(ShoppingListRoute, () => {
  it('should list the items of the planned meals by aisle', async () => {
    expect.assertions(2)

    stubApi()

    await renderRoute()

    await expect(screen.findByText('Fruits et légumes')).resolves.toBeOnTheScreen()
    expect(screen.getByText('Pour : Tarte aux poireaux')).toBeOnTheScreen()
  })

  it('should open the planning from the empty list', async () => {
    expect.assertions(1)

    stubApi({
      'GET /me/shopping-list': () => {
        return Response.json({ items: [], stocked: [] })
      },
    })

    await renderRoute()
    await fireEvent.press(await screen.findByText('Ouvrir le planning'))

    expect(screen.getByRole('tab', { name: 'Planning', selected: true })).toBeVisible()
  })

  it('should check an item with the needs it shows', async () => {
    expect.assertions(2)

    let status = 'TO_BUY'
    const fetchStub = stubApi({
      [`PUT /me/shopping-items/${LEEK_ID}/checked`]: () => {
        status = 'CHECKED'

        return noContent()
      },
      'GET /me/shopping-list': () => {
        return Response.json({ items: [{ ...leeks, status }], stocked: [] })
      },
    })

    await renderRoute()
    await fireEvent.press(await screen.findByRole('checkbox', { name: /Poireau/u }))

    await expect(screen.findByText('Dans le panier')).resolves.toBeOnTheScreen()

    await waitFor(async () => {
      await expect(bodiesTo(fetchStub, `PUT /me/shopping-items/${LEEK_ID}/checked`)).resolves.toMatchObject([
        { addedNeed: false, checked: true, needs: [{ mealPlanEntryId: MEAL_ID, quantity: 3, unitCode: 'piece' }], recipeNeeds: [] },
      ])
    })
  })

  it('should put an item back and say so when its check fails', async () => {
    expect.assertions(2)

    stubApi({ [`PUT /me/shopping-items/${LEEK_ID}/checked`]: problemResponse })

    await renderRoute()
    await fireEvent.press(await screen.findByRole('checkbox', { name: /Poireau/u }))

    await expect(screen.findByText("La liste n'a pas pu être modifiée. Vérifiez la connexion et réessayez.")).resolves.toBeOnTheScreen()
    expect(screen.queryByText('Dans le panier')).toBeNull()
  })

  it('should remove an item, then bring it back on Annuler', async () => {
    expect.assertions(2)

    const fetchStub = stubApi({ [`PUT /me/shopping-items/${LEEK_ID}/removed`]: noContent })

    await renderRoute()
    await fireEvent(await screen.findByRole('checkbox', { name: /Poireau/u }), 'longPress')
    await fireEvent.press(screen.getByText('Retirer de la liste'))
    await fireEvent.press(within(screen.getByTestId('removed-toast')).getByText('Annuler'))

    await waitFor(async () => {
      await expect(bodiesTo(fetchStub, `PUT /me/shopping-items/${LEEK_ID}/removed`)).resolves.toMatchObject([{ removed: true }, { removed: false }])
    })

    await expect(bodiesTo(fetchStub, `PUT /me/shopping-items/${LEEK_ID}/removed`)).resolves.toMatchObject([
      { needs: [{ mealPlanEntryId: MEAL_ID, quantity: 3 }] },
      { needs: [{ mealPlanEntryId: MEAL_ID, quantity: 3 }] },
    ])
  })

  it('should add a known ingredient by hand', async () => {
    expect.assertions(1)

    const fetchStub = stubApi({
      [`PUT /me/shopping-items/${LEMON_ID}/added`]: noContent,
      'GET /ingredients': () => {
        return Response.json({ items: [{ id: LEMON_ID, name: 'Citron', defaultUnitCode: 'piece' }], nextCursor: null })
      },
    })

    await renderRoute()
    await fireEvent.changeText(await screen.findByLabelText('Ajouter un article'), 'cit')
    await fireEvent.press(await screen.findByText('Citron'))

    await waitFor(async () => {
      await expect(bodiesTo(fetchStub, `PUT /me/shopping-items/${LEMON_ID}/added`)).resolves.toMatchObject([{ quantity: null, unitCode: null }])
    })
  })

  it('should add the existing ingredient when the name created is taken', async () => {
    expect.assertions(1)

    const fetchStub = stubApi({
      [`PUT /me/shopping-items/${LEMON_ID}/added`]: noContent,
      'GET /ingredients': () => {
        return Response.json({ items: [], nextCursor: null })
      },
      'POST /ingredients': () => {
        return Response.json({ id: LEMON_ID, name: 'Citron', defaultAisleCode: 'produce', defaultUnitCode: 'piece', unitCodes: ['piece'] })
      },
    })

    await renderRoute()
    await fireEvent.changeText(await screen.findByLabelText('Ajouter un article'), 'citron')
    await fireEvent.press(await screen.findByText('Créer « citron »'))
    await fireEvent.press(screen.getByText('À la pièce'))
    await fireEvent.press(screen.getByText('Unité par défaut'))
    await fireEvent.press(screen.getByText('pièce'))
    await fireEvent.press(screen.getByText('Créer'))

    await waitFor(async () => {
      await expect(bodiesTo(fetchStub, `PUT /me/shopping-items/${LEMON_ID}/added`)).resolves.toMatchObject([{ quantity: null, unitCode: null }])
    })
  })

  it('should show the ingredients already in stock, and add one back by hand', async () => {
    expect.assertions(1)

    const fetchStub = stubApi({
      [`PUT /me/shopping-items/${SALT_ID}/added`]: noContent,
      'GET /me/shopping-list': () => {
        return Response.json({ items: [leeks], stocked: [{ ingredientId: LEMON_ID, name: 'Citron' }, { ingredientId: SALT_ID, name: 'Sel' }] })
      },
    })

    await renderRoute()
    await fireEvent.press(await screen.findByText('Déjà en stock'))
    await fireEvent.press(screen.getByText('Sel'))

    await waitFor(async () => {
      await expect(bodiesTo(fetchStub, `PUT /me/shopping-items/${SALT_ID}/added`)).resolves.toMatchObject([{ quantity: null, unitCode: null }])
    })
  })

  it('should put the cart away at the location of its aisle, as a new batch, and take it out of the list', async () => {
    expect.assertions(3)

    let isPutAway = false
    const fetchStub = stubApi({
      'GET /me/shopping-list': () => {
        return Response.json(isPutAway ? { items: [], stocked: [{ ingredientId: LEEK_ID, name: 'Poireau' }] } : { items: [{ ...leeks, status: 'CHECKED' }], stocked: [] })
      },
      'POST /me/shopping-list/put-away': () => {
        isPutAway = true

        return noContent()
      },
    })

    await renderRoute()
    await fireEvent.press(await screen.findByText('Ranger dans le stock'))
    await screen.findByText('Frigo')
    await fireEvent.press(screen.getByText('Ranger (1)'))

    await waitFor(() => {
      expect(screen.queryByText('Dans le panier')).toBeNull()
    })

    const bodies = await bodiesTo(fetchStub, 'POST /me/shopping-list/put-away')

    expect(bodies).toMatchObject([{
      items: [{
        ingredientId: LEEK_ID,
        addedNeed: false,
        locationCode: 'fridge',
        needs: [{ mealPlanEntryId: MEAL_ID, quantity: 3, unitCode: 'piece' }],
        quantity: 3,
        recipeNeeds: [],
        unitCode: 'piece',
      }],
    }])
    expect(JSON.stringify(bodies)).toMatch(/"stockItemId":"[\da-f]{8}-[\da-f]{4}-7/u)
  })

  it('should bring the cart back and say so when putting it away fails', async () => {
    expect.assertions(2)

    stubApi({
      'POST /me/shopping-list/put-away': problemResponse,
      'GET /me/shopping-list': () => {
        return Response.json({ items: [{ ...leeks, status: 'CHECKED' }], stocked: [] })
      },
    })

    await renderRoute()
    await fireEvent.press(await screen.findByText('Ranger dans le stock'))
    await fireEvent.press(screen.getByText('Ranger (1)'))

    await expect(screen.findByText("La liste n'a pas pu être modifiée. Vérifiez la connexion et réessayez.")).resolves.toBeOnTheScreen()
    expect(screen.getByText('Dans le panier')).toBeOnTheScreen()
  })
})
