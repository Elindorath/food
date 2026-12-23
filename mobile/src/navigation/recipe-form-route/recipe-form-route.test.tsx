import { describe, expect, it, vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'
import { fireEvent, screen, waitFor } from '@/test-utilities'

import { createQueryClient, renderNavigator } from '../render-navigator'

import { RecipeFormRoute } from './recipe-form-route'

type Handler = (request: Request) => Promise<Response> | Response

const API_URL = 'https://api.test'
const INGREDIENT_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const EGGS_ID = '019b0f7e-0000-7000-8000-0000000000c2'
const UUID_V7 = /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u

const createdRecipe = { id: 'r1', title: 'Cookies' }
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const AUTHOR_ID = '019b0f7e-0000-7000-8000-0000000000a1'

const recipe = {
  authorId: AUTHOR_ID,
  id: RECIPE_ID,
  cookDuration: 'PT10M',
  description: 'Pour 12 crêpes.',
  difficulty: 2,
  dishTypeCode: 'MAIN',
  ingredients: [{ ingredientId: INGREDIENT_ID, quantity: 250, unitCode: 'g' }],
  photoUrl: null,
  prepDuration: 'PT0S',
  servings: 4,
  steps: [{ duration: null, instruction: 'Mélanger.' }],
  title: 'Crêpes',
}

const expectDetail = async () => {
  await waitFor(() => {
    expect(screen.getByText('Commencer la recette')).toBeVisible()
  })
}

const fillAndSubmit = async () => {
  await fireEvent.changeText(screen.getByPlaceholderText('Ex. Cookies aux pépites de chocolat'), 'Cookies')
  await fireEvent.press(screen.getByText('2'))
  await fireEvent.press(await screen.findByText('Plat'))
  await fireEvent.press(screen.getByText('Enregistrer'))
}

const preconditionFailedResponse = () => {
  return Response.json({ status: 412, title: 'Precondition Failed', type: 'about:blank' }, {
    headers: { 'Content-Type': 'application/problem+json' },
    status: 412,
  })
}

/** The recipe as `GET /recipes/{id}` answers it, at the version `etag`. */
const recipeHandlers = (etag: () => string, current: () => typeof recipe = () => {
  return recipe
}) => {
  return {
    [`GET /recipes/${RECIPE_ID}`]: () => {
      return Response.json(current(), { headers: [['ETag', etag()]] })
    },
    'GET /me': () => {
      return Response.json({ id: AUTHOR_ID })
    },
    'GET /me/recipes': () => {
      return Response.json({ items: [], nextCursor: null })
    },
  }
}

/** The form of the recipe, opened from its detail. */
const renderEdition = async () => {
  const queryClient = createQueryClient()
  const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

  await renderNavigator({
    initialState: { routes: [{ name: 'tabs' }, { name: 'recipeDetail', params: { recipeId: RECIPE_ID } }, { name: 'recipeForm', params: { recipeId: RECIPE_ID } }] },
    queryClient,
  })
  await fireEvent.changeText(await screen.findByDisplayValue('Crêpes'), 'Crêpes fines')

  return invalidateQueries
}

const renderForm = async () => {
  const queryClient = createQueryClient()
  const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

  await renderNavigator({ initialState: { routes: [{ name: 'tabs' }, { name: 'recipeForm' }] }, queryClient })

  return invalidateQueries
}

/** Points the client at `API_URL` and answers each request by `METHOD /path`; the units, dish types and ingredients by default. */
const stubApi = (handlers: { [route: string]: Handler; } = {}) => {
  client.setConfig({ baseURL: API_URL })

  const routes = new Map<string, Handler>(Object.entries({
    'GET /aisle-kinds': () => {
      return Response.json({ items: [{ code: 'grocery', defaultStorageLocationCode: 'pantry', label: 'Épicerie', rank: 50 }], nextCursor: null })
    },
    'GET /dish-types': (request) => {
      const url = new URL(request.url)

      return Response.json(
        url.searchParams.has('cursor')
          ? { items: [{ code: 'MAIN', imageUrl: null, label: 'Plat', rank: 20 }], nextCursor: null }
          : { items: [{ code: 'STARTER', imageUrl: null, label: 'Entrée', rank: 10 }], nextCursor: 'next' },
      )
    },
    'GET /ingredients': () => {
      return Response.json({ items: [{ id: INGREDIENT_ID, name: 'Farine', defaultUnitCode: 'g' }], nextCursor: null })
    },
    'GET /units': () => {
      return Response.json({ items: [{ abbreviation: 'g', code: 'g', dimension: 'MASS', label: 'gramme' }, { abbreviation: '', code: 'piece', dimension: 'COUNT', label: 'pièce' }], nextCursor: null })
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

    expect(screen.getByLabelText('Compte')).toBeVisible()
  })

  it('should offer the dish types of every page', async () => {
    expect.assertions(2)

    stubApi()

    await renderForm()

    await expect(screen.findByText('Entrée')).resolves.toBeOnTheScreen()
    await expect(screen.findByText('Plat')).resolves.toBeOnTheScreen()
  })

  it('should search the typed text, then add an ingredient created from it with its default unit', async () => {
    expect.assertions(4)

    const bodies: unknown[] = []
    const fetchStub = stubApi({
      'POST /ingredients': async (request) => {
        bodies.push(await request.json())

        return Response.json({ id: EGGS_ID, name: 'Œufs', defaultAisleCode: 'grocery', defaultUnitCode: 'piece', unitCodes: ['piece'] }, { status: 201 })
      },
    })

    await renderForm()
    await fireEvent.changeText(screen.getByPlaceholderText('Ajouter un ingrédient'), ' Œufs')
    // The suggestions come back once the debounced search is sent.
    await screen.findByText('Farine')
    await fireEvent.press(screen.getByText('Créer « Œufs »'))

    const search = fetchStub.mock.calls.map(([request]) => {
      return new URL(request.url)
    }).find(({ pathname }) => {
      return pathname === '/ingredients'
    })

    expect(search?.searchParams.get('q')).toBe('Œufs')

    await fireEvent.press(screen.getByText('À la pièce'))
    await fireEvent.press(screen.getByText('Unité par défaut'))
    // The caption of « À la pièce » comes first, then the unit in the list.
    await fireEvent.press(screen.getAllByText('pièce')[1])
    await fireEvent.press(screen.getByText('Créer'))

    await expect(screen.findByText('Œufs')).resolves.toBeOnTheScreen()
    expect(bodies).toMatchObject([{ name: 'Œufs', defaultAisleCode: 'grocery', defaultUnitCode: 'piece', measures: ['COUNT'] }])
    expect(bodies[0]).toHaveProperty('id', expect.stringMatching(UUID_V7))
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
      expect(screen.getByLabelText('Compte')).toBeVisible()
    })

    expect(bodies).toStrictEqual([expect.objectContaining({ difficulty: 2, dishTypeCode: 'MAIN', ingredients: [], servings: 4, steps: [], title: 'Cookies' })])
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
      expect(screen.getByLabelText('Compte')).toBeVisible()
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

  describe('of a recipe to change', () => {
    it('should send the whole form as a patch of the version read, then show the recipe as it is now', async () => {
      expect.hasAssertions()

      const patches: Array<{ body: unknown; ifMatch: string | null; isMergePatch: boolean; }> = []

      stubApi({
        ...recipeHandlers(() => {
          return '"3"'
        }),
        [`PATCH /recipes/${RECIPE_ID}`]: async (request) => {
          const body: unknown = await request.json()

          patches.push({ body, ifMatch: request.headers.get('If-Match'), isMergePatch: request.headers.get('Content-Type')?.startsWith('application/merge-patch+json') === true })

          return Response.json({ ...recipe, description: null, title: 'Crêpes fines' }, { headers: [['ETag', '"4"']] })
        },
      })

      const invalidateQueries = await renderEdition()

      await fireEvent.changeText(screen.getByDisplayValue('Pour 12 crêpes.'), '')
      await fireEvent.press(screen.getByText('Enregistrer'))
      await expectDetail()

      expect(screen.getAllByText('Crêpes fines').length).toBeGreaterThan(0)
      expect(patches).toStrictEqual([{
        body: {
          cookDuration: 'PT10M',
          description: null,
          difficulty: 2,
          dishTypeCode: 'MAIN',
          ingredients: [{ ingredientId: INGREDIENT_ID, quantity: 250, unitCode: 'g' }],
          prepDuration: null,
          servings: 4,
          steps: [{ instruction: 'Mélanger.' }],
          title: 'Crêpes fines',
        },
        ifMatch: '"3"',
        isMergePatch: true,
      }])
      expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: [{ url: '/me/recipes' }] })
    })

    it('should send the patch again over the latest version on « Garder ma version »', async () => {
      expect.hasAssertions()

      let etag = '"3"'
      const ifMatches: Array<string | null> = []

      stubApi({
        ...recipeHandlers(() => {
          return etag
        }),
        [`PATCH /recipes/${RECIPE_ID}`]: (request) => {
          ifMatches.push(request.headers.get('If-Match'))

          if (ifMatches.length === 1) {
            etag = '"5"'

            return preconditionFailedResponse()
          }

          return Response.json({ ...recipe, title: 'Crêpes fines' }, { headers: [['ETag', '"6"']] })
        },
      })

      await renderEdition()
      await fireEvent.press(screen.getByText('Enregistrer'))
      await fireEvent.press(await screen.findByText('Garder ma version'))
      await expectDetail()

      expect(ifMatches).toStrictEqual(['"3"', '"5"'])
    })

    it('should drop the form and show the latest version on « Voir la dernière version »', async () => {
      expect.hasAssertions()

      let current = recipe

      stubApi({
        ...recipeHandlers(() => {
          return current === recipe ? '"3"' : '"5"'
        }, () => {
          return current
        }),
        [`PATCH /recipes/${RECIPE_ID}`]: () => {
          current = { ...recipe, title: 'Crêpes de Marie' }

          return preconditionFailedResponse()
        },
      })

      await renderEdition()
      await fireEvent.press(screen.getByText('Enregistrer'))
      await fireEvent.press(await screen.findByText('Voir la dernière version'))
      await expectDetail()

      await expect(screen.findAllByText('Crêpes de Marie')).resolves.not.toHaveLength(0)
    })

    it('should say a recipe not found is missing', async () => {
      expect.assertions(1)

      stubApi({
        [`GET /recipes/${RECIPE_ID}`]: () => {
          return Response.json({ status: 404, title: 'Not Found', type: 'about:blank' }, {
            headers: { 'Content-Type': 'application/problem+json' },
            status: 404,
          })
        },
      })

      await renderNavigator({ initialState: { routes: [{ name: 'tabs' }, { name: 'recipeForm', params: { recipeId: RECIPE_ID } }] } })

      await expect(screen.findByText('Recette introuvable')).resolves.toBeVisible()
    })
  })
})
