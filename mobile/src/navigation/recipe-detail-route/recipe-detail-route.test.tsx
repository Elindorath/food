import { describe, expect, it } from 'vitest'

import { DEFAULT_SETTINGS } from '@/account/settings'
import { storeSettings } from '@/account/stored-settings'
import { startOfWeek } from '@/components/planning/planning'
import { versionedRecipeQueryOptions } from '@/services/api/versioned-recipe'
import { fireEvent, screen, waitFor } from '@/test-utilities'

import { createQueryClient } from '../render-navigator'

import { RecipeDetailRoute } from './recipe-detail-route'
import { API_URL, AUTHOR_ID, EGG_ID, FLOUR_ID, notFoundResponse, recipe, RECIPE_ID, recipeResponse, renderDetail, stubApi } from './recipe-detail-stub'

const OTHER_USER_ID = '019b0f7e-0000-7000-8000-0000000000a2'
const MEAL_ID = '019b0f7e-0000-7000-8000-0000000000d1'
const SESSION_ID = '019b0f7e-0000-7000-8000-0000000000e1'

const deleteRecipe = async () => {
  await fireEvent.press(await screen.findByLabelText('Actions sur la recette'))
  await fireEvent.press(screen.getByText('Supprimer la recette'))
  await fireEvent.press(screen.getByText('Supprimer'))
}

/** The requests sent with `method` to a path holding `path`. */
const requestsTo = (fetchStub: ReturnType<typeof stubApi>, method: string, path: string) => {
  return fetchStub.mock.calls.flatMap(([request]) => {
    const { pathname } = new URL(request.url)

    return (request.method === method && pathname.includes(path)) ? [request] : []
  })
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

    expect(screen.getByLabelText('Compte')).toBeVisible()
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

  it('should scale the quantities to the servings chosen, and read the stock for them', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi()

    await renderDetail()
    await screen.findByText('Farine')
    await fireEvent.press(screen.getByLabelText('Augmenter'))
    await fireEvent.press(screen.getByLabelText('Augmenter'))

    await expect(screen.findByText('375')).resolves.toBeOnTheScreen()
    expect(screen.getByText('4 ½')).toBeOnTheScreen()

    await waitFor(() => {
      expect(requestsTo(fetchStub, 'GET', '/me/recipe-stock/').some((request) => {
        const { searchParams: searchParameters } = new URL(request.url)

        return searchParameters.get('servings') === '6'
      })).toBe(true)
    })
  })

  it('should show the servings of the cooking session in progress, without changing them', async () => {
    expect.assertions(2)

    stubApi({
      [`GET /me/recipes/${RECIPE_ID}/cooking-session`]: () => {
        return Response.json({
          id: SESSION_ID,
          recipeId: RECIPE_ID,
          abandonedAt: null,
          checkedIngredientIds: [],
          checkedStepPositions: [0],
          finishedAt: null,
          recipeVersion: 1,
          servings: 6,
        })
      },
    })

    await renderDetail()

    await expect(screen.findByText('375')).resolves.toBeOnTheScreen()
    expect(screen.getByLabelText('Augmenter')).toBeDisabled()
  })

  it('should say what the stock covers of each ingredient, then add what it lacks to the shopping list', async () => {
    expect.hasAssertions()

    const fetchStub = stubApi({
      [`GET /me/recipe-stock/${RECIPE_ID}`]: () => {
        return Response.json({
          items: [
            { ingredientId: FLOUR_ID, name: 'Farine', inShoppingList: false, inStock: 175, isStaple: false, missing: 75, needed: 250, take: 175, unitCode: 'g' },
            { ingredientId: EGG_ID, name: 'Œuf', inShoppingList: false, inStock: 6, isStaple: false, missing: 0, needed: 3, take: 3, unitCode: 'piece' },
          ],
        })
      },
      'PUT /me/shopping-list/recipe-needs': () => {
        return new Response(null, { status: 204 })
      },
    })

    await renderDetail()

    await expect(screen.findByText('Manque 75 g')).resolves.toBeOnTheScreen()
    expect(screen.getByText('En stock')).toBeOnTheScreen()
    expect(screen.getByText('1 manquant sur 2')).toBeOnTheScreen()

    await fireEvent.press(screen.getByText('Ajouter 1 manquant aux courses'))

    await expect(screen.findByText('1 ingrédient ajouté aux courses')).resolves.toBeOnTheScreen()

    const [write] = requestsTo(fetchStub, 'PUT', '/recipe-needs')
    const body: unknown = await write.json()

    expect(body).toMatchObject({ recipeId: RECIPE_ID, items: [{ ingredientId: FLOUR_ID, quantity: 75, unitCode: 'g' }] })
  })

  it('should point out the ingredient the food preferences avoid', async () => {
    expect.hasAssertions()

    storeSettings({ ...DEFAULT_SETTINGS, avoidedIngredients: [{ id: EGG_ID, name: 'Œuf' }] })
    stubApi({
      [`GET /me/recipe-stock/${RECIPE_ID}`]: () => {
        return Response.json({
          items: [{ ingredientId: EGG_ID, name: 'Œuf', inShoppingList: false, inStock: 6, isStaple: false, missing: 0, needed: 3, take: 3, unitCode: 'piece' }],
        })
      },
    })

    await renderDetail()

    await expect(screen.findByText('Œuf, exclu de vos préférences.')).resolves.toBeOnTheScreen()
    expect(screen.getByText('Contient un ingrédient à éviter')).toBeOnTheScreen()

    await waitFor(() => {
      expect(screen.getByText('À éviter')).toBeOnTheScreen()
    })
  })

  it('should say when the recipe is planned, then move that meal from « Replanifier »', async () => {
    expect.hasAssertions()

    const date = Temporal.Now.plainDateISO().add({ days: 2 })
    const entry = { id: MEAL_ID, date: date.toString(), recipe: { ...recipe, ratingAverage: null, ratingCount: 0 }, recipeArchived: false, servings: 2, slot: 'DINNER' }
    const fetchStub = stubApi({
      [`PATCH /me/meal-plan-entries/${MEAL_ID}`]: () => {
        return Response.json({ ...entry, slot: 'LUNCH' })
      },
      'GET /me/meal-plan-entries': () => {
        return Response.json({ items: [entry], nextCursor: null })
      },
    })

    await renderDetail()

    await expect(screen.findByText(/^Prévue .+, soir$/u)).resolves.toBeOnTheScreen()

    await fireEvent.press(screen.getByText('Replanifier'))
    await fireEvent.press(screen.getByRole('tab', { name: 'Midi' }))
    await fireEvent.press(screen.getByText('Enregistrer'))

    await expect(screen.findByText(/^Repas déplacé : .+, midi$/u)).resolves.toBeOnTheScreen()

    const [move] = requestsTo(fetchStub, 'PATCH', '/me/meal-plan-entries/')
    const body: unknown = await move.json()

    expect(body).toMatchObject({ date: date.toString(), servings: 2, slot: 'LUNCH' })
  })
})
