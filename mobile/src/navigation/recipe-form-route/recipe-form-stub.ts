import { launchImageLibraryAsync } from 'expo-image-picker'
import { expect, vi } from 'vitest'
import * as z from 'zod'

import { client } from '@/services/api/gen/.kubb/client'
import { fireEvent, screen, waitFor } from '@/test-utilities'

import { createQueryClient, renderNavigator } from '../render-navigator'

import type { Recipe } from '@/services/api/gen/types/Recipe'

type Handler = (request: Request) => Promise<Response> | Response

const API_URL = 'https://api.test'
const INGREDIENT_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const EGGS_ID = '019b0f7e-0000-7000-8000-0000000000c2'
const UUID_V7 = /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u

const createdRecipe = { id: 'r1', title: 'Cookies' }
const PHOTO_ID = '019b0f7e-0000-7000-8000-0000000000d1'
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const AUTHOR_ID = '019b0f7e-0000-7000-8000-0000000000a1'

const recipe: Omit<Recipe, 'steps'> & { steps: Array<{ duration: string | null; instruction: string; }>; } = {
  authorId: AUTHOR_ID,
  id: RECIPE_ID,
  photoId: null,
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

/** Answers the photos sent, whatever the id the form drew. */
const photoHandler = (answer: (request: Request, id: string) => Promise<Response> | Response) => {
  return { 'PUT /me/photos': async (request: Request) => {
    const { pathname } = new URL(request.url)

    return answer(request, pathname.slice(pathname.lastIndexOf('/') + 1))
  } }
}

const withPhotoIdSchema = z.object({ photoId: z.string() })

/** The photo a recipe sent takes. */
const photoIdOf = (body: unknown) => {
  return withPhotoIdSchema.parse(body).photoId
}

/** Picks the photo `uri` in the system library, for a form without photo or in place of its own. */
const pickPhoto = async (uri: string, label = 'Ajouter une photo') => {
  vi.mocked(launchImageLibraryAsync).mockResolvedValueOnce({ assets: [{ height: 1_600, uri, width: 1_200 }], canceled: false })

  await fireEvent.press(await screen.findByLabelText(label))
  await fireEvent.press(await screen.findByText('Choisir dans la photothèque'))
  await screen.findByLabelText('Remplacer la photo')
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

/** Points the client at `API_URL` and answers each request by `METHOD /path`, or by the path above it; the units, dish types and ingredients by default. */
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
    const handler = routes.get(`${request.method} ${pathname}`) ?? routes.get(`${request.method} ${pathname.slice(0, pathname.lastIndexOf('/'))}`)

    if (handler === undefined) {
      throw new Error(`Unexpected ${request.method} ${request.url}`)
    }

    return handler(request)
  })

  vi.stubGlobal('fetch', fetchStub)

  return fetchStub
}

export {
  createdRecipe,
  EGGS_ID,
  expectDetail,
  fillAndSubmit,
  INGREDIENT_ID,
  PHOTO_ID,
  photoHandler,
  photoIdOf,
  pickPhoto,
  preconditionFailedResponse,
  recipe,
  RECIPE_ID,
  recipeHandlers,
  renderEdition,
  renderForm,
  stubApi,
  UUID_V7,
}
