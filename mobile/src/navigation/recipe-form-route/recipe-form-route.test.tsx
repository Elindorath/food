import { describe, expect, it, vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'
import { fireEvent, screen, waitFor } from '@/test-utilities'

import { createQueryClient, renderNavigator } from '../render-navigator'

import { RecipeFormRoute } from './recipe-form-route'

type Handler = (request: Request) => Promise<Response> | Response

const API_URL = 'https://api.test'
const INGREDIENT_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const UUID_V7 = /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u

const createdRecipe = { id: 'r1', title: 'Cookies' }

const fillAndSubmit = async () => {
  await fireEvent.changeText(screen.getByPlaceholderText('Ex. Cookies aux pépites de chocolat'), 'Cookies')
  await fireEvent.press(screen.getByText('2'))
  await fireEvent.press(screen.getByText('Enregistrer'))
}

const renderForm = async () => {
  const queryClient = createQueryClient()
  const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

  await renderNavigator({ initialState: { routes: [{ name: 'tabs' }, { name: 'recipeForm' }] }, queryClient })

  return invalidateQueries
}

/** Points the client at `API_URL` and answers each request by `METHOD /path`; the units, categories and ingredients by default. */
const stubApi = (handlers: { [route: string]: Handler; } = {}) => {
  client.setConfig({ baseURL: API_URL })

  const routes = new Map<string, Handler>(Object.entries({
    'GET /categories': (request) => {
      const url = new URL(request.url)

      return Response.json(
        url.searchParams.has('cursor')
          ? { items: [{ id: 'c2', kind: 'TAG', label: 'Rapide' }], nextCursor: null }
          : { items: [{ id: 'c1', kind: 'DISH_TYPE', label: 'Dessert' }], nextCursor: 'next' },
      )
    },
    'GET /ingredients': () => {
      return Response.json({ items: [{ id: INGREDIENT_ID, name: 'Farine', defaultUnitCode: 'g' }], nextCursor: null })
    },
    'GET /units': () => {
      return Response.json({ items: [{ abbreviation: 'g', code: 'g', dimension: 'MASS', label: 'gramme' }], nextCursor: null })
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

describe(RecipeFormRoute, () => {
  it('should close the recipe form', async () => {
    expect.assertions(1)

    stubApi()

    await renderForm()
    await fireEvent.press(screen.getAllByLabelText('Fermer')[0])

    expect(screen.getByText('Ajouter une recette')).toBeVisible()
  })

  it('should offer the categories of every page', async () => {
    expect.assertions(2)

    stubApi()

    await renderForm()

    await expect(screen.findByText('Dessert')).resolves.toBeOnTheScreen()
    await expect(screen.findByText('Rapide')).resolves.toBeOnTheScreen()
  })

  it('should suggest the ingredients matching the typed text, without « Créer »', async () => {
    expect.assertions(3)

    const fetchStub = stubApi()

    await renderForm()
    await fireEvent.changeText(screen.getByPlaceholderText('Ajouter un ingrédient'), ' far')

    await expect(screen.findByText('Farine')).resolves.toBeOnTheScreen()
    expect(screen.queryByText('Créer « far »')).toBeNull()

    const search = fetchStub.mock.calls.map(([request]) => {
      return new URL(request.url)
    }).find(({ pathname }) => {
      return pathname === '/ingredients'
    })

    expect(search?.searchParams.get('q')).toBe('far')
  })

  it('should create the recipe, refresh the list of recipes and close the form', async () => {
    expect.hasAssertions()

    const bodies: unknown[] = []

    stubApi({
      'POST /recipes': async (request) => {
        bodies.push(await request.json())

        return Response.json(createdRecipe, { status: 201 })
      },
    })

    const invalidateQueries = await renderForm()

    await fillAndSubmit()

    await waitFor(() => {
      expect(screen.getByText('Ajouter une recette')).toBeVisible()
    })

    expect(bodies).toStrictEqual([expect.objectContaining({ difficulty: 2, ingredients: [], servings: 4, steps: [], title: 'Cookies' })])
    expect(bodies[0]).toHaveProperty('id', expect.stringMatching(UUID_V7))
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: [{ url: '/me/recipes' }] })
  })

  it('should keep the form after a network failure, and send the same id again', async () => {
    expect.hasAssertions()

    const bodies: unknown[] = []

    stubApi({
      'POST /recipes': async (request) => {
        bodies.push(await request.json())

        if (bodies.length === 1) {
          throw new TypeError('Network request failed')
        }

        return Response.json(createdRecipe, { status: 201 })
      },
    })

    await renderForm()
    await fillAndSubmit()

    await expect(screen.findByText('Enregistrement impossible. Vérifiez la connexion et réessayez.')).resolves.toBeVisible()

    await fireEvent.press(screen.getByText('Enregistrer'))

    await waitFor(() => {
      expect(screen.getByText('Ajouter une recette')).toBeVisible()
    })

    expect(bodies).toHaveLength(2)
    expect(bodies[1]).toStrictEqual(bodies[0])
  })

  it('should tell a refused recipe apart from a failure worth retrying', async () => {
    expect.assertions(1)

    stubApi({
      'POST /recipes': () => {
        return Response.json(
          { code: 'validation-failed', errors: [], status: 422, title: 'Request validation failed', type: '/problems/validation-failed' },
          { headers: { 'Content-Type': 'application/problem+json' }, status: 422 },
        )
      },
    })

    await renderForm()
    await fillAndSubmit()

    await expect(screen.findByText("La recette n'a pas pu être enregistrée.")).resolves.toBeOnTheScreen()
  })
})
