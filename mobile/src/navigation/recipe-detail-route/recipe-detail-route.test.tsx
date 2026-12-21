import { describe, expect, it, vi } from 'vitest'

import { startOfWeek } from '@/components/planning/planning'
import { client } from '@/services/api/gen/.kubb/client'
import { versionedRecipeQueryOptions } from '@/services/api/versioned-recipe'
import { fireEvent, screen, waitFor } from '@/test-utilities'

import { createQueryClient, renderNavigator } from '../render-navigator'

import { RecipeDetailRoute } from './recipe-detail-route'

type Handler = (request: Request) => Promise<Response> | Response

const API_URL = 'https://api.test'
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const FLOUR_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const EGG_ID = '019b0f7e-0000-7000-8000-0000000000c2'
const AUTHOR_ID = '019b0f7e-0000-7000-8000-0000000000a1'
const OTHER_USER_ID = '019b0f7e-0000-7000-8000-0000000000a2'
const MEAL_ID = '019b0f7e-0000-7000-8000-0000000000d1'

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

const deleteRecipe = async () => {
  await fireEvent.press(await screen.findByLabelText('Actions sur la recette'))
  await fireEvent.press(screen.getByText('Supprimer la recette'))
  await fireEvent.press(screen.getByText('Supprimer'))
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

const renderDetail = async (queryClient = createQueryClient()) => {
  await renderNavigator({ initialState: { routes: [{ name: 'tabs' }, { name: 'recipeDetail', params: { recipeId: RECIPE_ID } }] }, queryClient })
}

/** Points the client at `API_URL` and answers each request by `METHOD /path`; by default, the recipe of the caller and its references. */
const stubApi = (handlers: { [route: string]: Handler; } = {}) => {
  client.setConfig({ baseURL: API_URL })

  const routes = new Map<string, Handler>(Object.entries({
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

        return recipeResponse()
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

  it.for([
    { userId: AUTHOR_ID, actionsCount: 1 },
    { userId: OTHER_USER_ID, actionsCount: 0 },
  ])('should offer the actions on the recipe to its author only', async ({ userId, actionsCount }) => {
    expect.assertions(1)

    stubApi({
      'GET /me': () => {
        return Response.json({ id: userId })
      },
    })

    await renderDetail()
    await screen.findByText('Farine')

    expect(screen.queryAllByLabelText('Actions sur la recette')).toHaveLength(actionsCount)
  })

  it('should open the form of the recipe from « Modifier la recette »', async () => {
    expect.assertions(1)

    stubApi()

    await renderDetail()
    await fireEvent.press(await screen.findByLabelText('Actions sur la recette'))
    await fireEvent.press(screen.getByText('Modifier la recette'))

    await expect(screen.findByDisplayValue('Crêpes')).resolves.toBeVisible()
  })

  it('should delete the recipe once confirmed, then say so on Mes recettes', async () => {
    expect.assertions(2)

    const fetchStub = stubApi({
      [`DELETE /recipes/${RECIPE_ID}`]: () => {
        return new Response(null, { status: 204 })
      },
    })

    await renderDetail()
    await deleteRecipe()

    await expect(screen.findByText('Recette supprimée')).resolves.toBeVisible()
    expect(fetchStub.mock.calls.map(([request]) => {
      return `${request.method} ${request.url.replace(API_URL, '')}`
    })).toContain(`DELETE /recipes/${RECIPE_ID}`)
  })

  it('should stay on the recipe and say why when the deletion fails', async () => {
    expect.assertions(2)

    stubApi({
      [`DELETE /recipes/${RECIPE_ID}`]: () => {
        throw new TypeError('Network request failed')
      },
    })

    await renderDetail()
    await deleteRecipe()

    await expect(screen.findByText('Suppression impossible. Vérifiez la connexion et réessayez.')).resolves.toBeVisible()
    expect(screen.getAllByText('Crêpes').length).toBeGreaterThan(0)
  })

  it('should start the cooking progress over once the recipe has another version', async () => {
    expect.assertions(2)

    const queryClient = createQueryClient()

    stubApi()

    await renderDetail(queryClient)
    await fireEvent.press(await screen.findByText('Commencer la recette'))
    await fireEvent.press(screen.getByText('Mélanger la farine et les œufs.'))

    expect(screen.getByText('1 / 1 étapes')).toBeOnTheScreen()

    queryClient.setQueryData(versionedRecipeQueryOptions(RECIPE_ID).queryKey, { etag: '"2"', recipe })

    await waitFor(() => {
      expect(screen.getByText('0 / 1 étapes')).toBeOnTheScreen()
    })
  })

  it('should plan the recipe on the chosen meal, then open its week from the Toast', async () => {
    expect.hasAssertions()

    const today = Temporal.Now.plainDateISO()
    const fetchStub = stubApi({
      'GET /me/meal-plan-entries': () => {
        return Response.json({ items: [], nextCursor: null })
      },
      'POST /me/meal-plan-entries': () => {
        return Response.json(
          { id: MEAL_ID, date: today.toString(), recipe: { ...recipe, ratingAverage: null, ratingCount: 0 }, recipeArchived: false, servings: 4, slot: 'LUNCH' },
          { status: 201 },
        )
      },
    })

    await renderDetail()
    await fireEvent.press(await screen.findByText('Planifier'))
    await fireEvent.press(screen.getByRole('tab', { name: 'Midi' }))
    await fireEvent.press(screen.getByText('Ajouter'))

    const toast = await screen.findByText(/^Ajoutée au planning : .+, midi$/u)
    const [creation] = fetchStub.mock.calls.flatMap(([request]) => {
      return request.method === 'POST' ? [request] : []
    })
    const body: unknown = await creation.json()

    expect(body).toMatchObject({ recipeId: RECIPE_ID, date: today.toString(), servings: 4, slot: 'LUNCH' })
    expect(toast).toBeOnTheScreen()

    await fireEvent.press(screen.getByText('Voir'))

    await waitFor(() => {
      expect(fetchStub.mock.calls.some(([request]) => {
        const url = new URL(request.url)

        return url.pathname === '/me/meal-plan-entries' && url.searchParams.get('from') === startOfWeek(today).toString()
      })).toBe(true)
    })
  })
})
