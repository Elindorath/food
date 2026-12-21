import { describe, expect, it, vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'
import { fireEvent, screen } from '@/test-utilities'

import { renderNavigator } from '../render-navigator'

import { RecipeDetailRoute } from './recipe-detail-route'

type Handler = (request: Request) => Promise<Response> | Response

const API_URL = 'https://api.test'
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const FLOUR_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const EGG_ID = '019b0f7e-0000-7000-8000-0000000000c2'

const recipe = {
  id: RECIPE_ID,
  categoryIds: ['c1'],
  cookDuration: 'PT10M',
  description: null,
  difficulty: 2,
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

const renderDetail = async () => {
  await renderNavigator({ initialState: { routes: [{ name: 'tabs' }, { name: 'recipeDetail', params: { recipeId: RECIPE_ID } }] } })
}

/** Points the client at `API_URL` and answers each request by `METHOD /path`; the recipe and its references by default. */
const stubApi = (handlers: { [route: string]: Handler; } = {}) => {
  client.setConfig({ baseURL: API_URL })

  const routes = new Map<string, Handler>(Object.entries({
    [`GET /recipes/${RECIPE_ID}`]: () => {
      return Response.json(recipe)
    },
    'GET /categories': () => {
      return Response.json({ items: [{ id: 'c1', kind: 'DISH_TYPE', label: 'Dessert' }], nextCursor: null })
    },
    'GET /ingredients': () => {
      return Response.json({
        items: [{ id: FLOUR_ID, name: 'Farine', defaultUnitCode: 'g' }, { id: EGG_ID, name: 'Œuf', defaultUnitCode: 'piece' }],
        nextCursor: null,
      })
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
    const handler = routes.get(`${request.method} ${pathname}`)

    if (handler === undefined) {
      throw new Error(`Unexpected ${request.method} ${request.url}`)
    }

    return handler(request)
  })

  vi.stubGlobal('fetch', fetchStub)

  return fetchStub
}

describe(RecipeDetailRoute, () => {
  it('should show the recipe with the names of its ingredients and units', async () => {
    expect.assertions(5)

    stubApi()

    await renderDetail()

    await expect(screen.findByText('Farine')).resolves.toBeOnTheScreen()
    expect(screen.getAllByText('Crêpes').length).toBeGreaterThan(0)
    expect(screen.getByText('Œuf')).toBeOnTheScreen()
    expect(screen.getByText('pièce')).toBeOnTheScreen()
    expect(screen.getByText('Dessert')).toBeOnTheScreen()
  })

  it('should read the ingredients of the recipe by their ids', async () => {
    expect.assertions(2)

    const fetchStub = stubApi()

    await renderDetail()

    await expect(screen.findByText('Farine')).resolves.toBeOnTheScreen()

    const ingredientsUrl = new URL(fetchStub.mock.calls.map(([request]) => {
      return request.url
    }).find((url) => {
      return url.includes('/ingredients')
    }) ?? '')

    expect(ingredientsUrl.searchParams.getAll('ids')).toStrictEqual([FLOUR_ID, EGG_ID])
  })

  it('should say a recipe not found is missing, without a retry', async () => {
    expect.assertions(2)

    stubApi({ [`GET /recipes/${RECIPE_ID}`]: notFoundResponse })

    await renderDetail()

    await expect(screen.findByText('Recette introuvable')).resolves.toBeOnTheScreen()
    expect(screen.queryByText('Réessayer')).toBeNull()
  })

  it('should show the recipe once a retry succeeds after a network failure', async () => {
    expect.assertions(1)

    let attempts = 0

    stubApi({
      [`GET /recipes/${RECIPE_ID}`]: () => {
        attempts += 1

        if (attempts === 1) {
          throw new TypeError('Network request failed')
        }

        return Response.json(recipe)
      },
    })

    await renderDetail()
    await fireEvent.press(await screen.findByText('Réessayer'))

    await expect(screen.findByText('Farine')).resolves.toBeOnTheScreen()
  })

  it('should go back from the loading screen', async () => {
    expect.assertions(1)

    const pending = Promise.withResolvers<Response>()

    stubApi({ [`GET /recipes/${RECIPE_ID}`]: async () => {
      return pending.promise
    } })

    await renderDetail()
    await fireEvent.press(screen.getByLabelText('Retour'))

    expect(screen.getByText('Ajouter une recette')).toBeVisible()
  })

  it('should turn to cooking, then back to consultation once finished', async () => {
    expect.assertions(1)

    stubApi()

    await renderDetail()
    await fireEvent.press(await screen.findByText('Commencer la recette'))
    await fireEvent.press(screen.getByText('Terminer'))

    expect(screen.getByText('Commencer la recette')).toBeOnTheScreen()
  })
})
