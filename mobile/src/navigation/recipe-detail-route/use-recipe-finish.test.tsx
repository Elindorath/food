import { describe, expect, it } from 'vitest'

import { fireEvent, screen, waitFor, within } from '@/test-utilities'

import { EGG_ID, FLOUR_ID, notFoundResponse, RECIPE_ID, renderDetail, stubApi } from './recipe-detail-stub'
import { useRecipeFinish } from './use-recipe-finish'

const CONSUMPTION_ID = '019b0f7e-0000-7000-8000-0000000000e1'
const stockState = { inShoppingList: false, isStaple: false, missing: 0 }
const UUID_V7 = /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u

/** The body of the first consumption sent. */
const consumptionBody = async (fetchStub: ReturnType<typeof stubApi>): Promise<unknown> => {
  const [request] = fetchStub.mock.calls.flatMap(([call]) => {
    return (call.method === 'POST' && call.url.endsWith('/stock-consumptions')) ? [call] : []
  })

  return request.clone().json()
}

/** Cooks the recipe, then presses « Terminer ». */
const finishCooking = async () => {
  await fireEvent.press(await screen.findByText('Commencer la recette'))
  await fireEvent.press(screen.getByText('Terminer'))
}

/** Presses the star of `value` in « Comment c'était ? ». */
const rate = async (value: number) => {
  await fireEvent.press(within(await screen.findByLabelText('Votre note')).getAllByRole('button')[value - 1])
}

/** The body of the first rating sent. */
const ratingBody = async (fetchStub: ReturnType<typeof stubApi>): Promise<unknown> => {
  const request = await waitFor(() => {
    const put = fetchStub.mock.calls.find(([call]) => {
      return call.method === 'PUT' && call.url.endsWith('/rating')
    })?.[0]

    if (put === undefined) {
      throw new Error('No rating sent')
    }

    return put
  })

  return request.clone().json()
}

/** Stubs the API with flour and two of the three eggs of the recipe in the stock, no sugar, and accepts their consumption and its cancellation. */
const stubConsumption = () => {
  return stubApi({
    [`GET /me/recipe-stock/${RECIPE_ID}`]: () => {
      return Response.json({
        items: [
          { ...stockState, ingredientId: FLOUR_ID, name: 'Farine', inStock: 1_000, needed: 250, take: 250, unitCode: 'g' },
          { ...stockState, ingredientId: EGG_ID, name: 'Œuf', inStock: 2, missing: 1, needed: 3, take: 2, unitCode: 'piece' },
          { ...stockState, ingredientId: 'sugar', name: 'Sucre', inStock: 0, missing: 100, needed: 100, take: 0, unitCode: 'g' },
        ],
      })
    },
    'DELETE /me/stock-consumptions/:id': () => {
      return new Response(null, { status: 204 })
    },
    'POST /me/stock-consumptions': () => {
      return Response.json({ id: CONSUMPTION_ID, recipeId: RECIPE_ID, occurredAt: '2026-12-22T12:00:00.000Z' }, { status: 201 })
    },
  })
}

describe(useRecipeFinish, () => {
  it('should ask for a review even when the stock holds none of the ingredients, and send neither review nor consumption on « Ignorer »', async () => {
    expect.assertions(3)

    const fetchStub = stubApi()

    await renderDetail()
    await finishCooking()

    await expect(screen.findByText('Comment c’était ?')).resolves.toBeOnTheScreen()

    await fireEvent.press(screen.getByText('Ignorer'))

    await expect(screen.findByText('Commencer la recette')).resolves.toBeOnTheScreen()
    expect(fetchStub.mock.calls.some(([request]) => {
      return request.url.endsWith('/stock-consumptions') || (request.method === 'PUT' && request.url.endsWith('/rating'))
    })).toBe(false)
  })

  it('should save the review, then say so', async () => {
    expect.assertions(2)

    const fetchStub = stubApi()

    await renderDetail()
    await finishCooking()
    await rate(5)
    await fireEvent.press(screen.getByText('Valider'))

    await expect(screen.findByText('Avis enregistré')).resolves.toBeOnTheScreen()
    await expect(ratingBody(fetchStub)).resolves.toMatchObject({ remark: null, value: 5 })
  })

  it('should save the review and take from the stock, then say both', async () => {
    expect.assertions(2)

    const fetchStub = stubConsumption()

    await renderDetail()
    await finishCooking()
    await rate(4)
    await fireEvent.press(screen.getByText('Valider'))

    await expect(screen.findByText('Avis et stock enregistrés')).resolves.toBeOnTheScreen()
    await expect(ratingBody(fetchStub)).resolves.toMatchObject({ value: 4 })
  })

  it('should take the checked ingredients from the stock for the servings of the recipe, then say so', async () => {
    expect.assertions(5)

    const fetchStub = stubConsumption()

    await renderDetail()
    await finishCooking()

    await expect(screen.findByText(/^Ingrédients utilisés pour 4 portions\./u)).resolves.toBeOnTheScreen()
    expect(fetchStub.mock.calls.some(([request]) => {
      const url = new URL(request.url)

      return url.pathname === `/me/recipe-stock/${RECIPE_ID}` && url.searchParams.get('servings') === '4'
    })).toBe(true)

    await fireEvent.press(screen.getByText('−2'))
    await fireEvent.press(screen.getByText('Valider'))

    await expect(screen.findByText('Stock mis à jour')).resolves.toBeOnTheScreen()

    const body = await consumptionBody(fetchStub)

    expect(body).toMatchObject({ recipeId: RECIPE_ID, items: [{ ingredientId: FLOUR_ID, quantity: 250, unitCode: 'g' }] })
    expect(body).toHaveProperty('id', expect.stringMatching(UUID_V7))
  })

  it('should give the stock back from « Annuler » of the Toast', async () => {
    expect.assertions(4)

    const fetchStub = stubConsumption()

    await renderDetail()
    await finishCooking()
    await fireEvent.press(await screen.findByText('Valider'))
    await fireEvent.press(within(await screen.findByTestId('screen-toast')).getByText('Annuler'))

    const deletion = await waitFor(() => {
      const request = fetchStub.mock.calls.find(([call]) => {
        return call.method === 'DELETE'
      })?.[0]

      expect(request).toBeDefined()

      return request
    })
    const deletionUrl = new URL(deletion?.url ?? '')

    await expect(consumptionBody(fetchStub)).resolves.toHaveProperty('id', deletionUrl.pathname.replace('/me/stock-consumptions/', ''))
    expect(screen.queryByText('Stock mis à jour')).not.toBeOnTheScreen()
    expect(screen.getByText('Commencer la recette')).toBeOnTheScreen()
  })

  it('should stay in cooking and say why when the stock cannot be read', async () => {
    expect.assertions(2)

    stubApi({
      [`GET /me/recipe-stock/${RECIPE_ID}`]: () => {
        throw new TypeError('Network request failed')
      },
    })

    await renderDetail()
    await finishCooking()

    await expect(screen.findByText('Le stock n\'a pas pu être lu. Vérifiez la connexion et réessayez.')).resolves.toBeOnTheScreen()
    expect(screen.getByText('Terminer')).toBeOnTheScreen()
  })

  it('should finish cooking and say why when the stock cannot be updated', async () => {
    expect.assertions(2)

    stubApi({
      [`GET /me/recipe-stock/${RECIPE_ID}`]: () => {
        return Response.json({ items: [{ ...stockState, ingredientId: FLOUR_ID, name: 'Farine', inStock: 1_000, needed: 250, take: 250, unitCode: 'g' }] })
      },
      'POST /me/stock-consumptions': () => {
        return notFoundResponse()
      },
    })

    await renderDetail()
    await finishCooking()
    await fireEvent.press(await screen.findByText('Valider'))

    await expect(screen.findByText('Le stock n\'a pas pu être mis à jour.')).resolves.toBeOnTheScreen()
    expect(screen.getByText('Commencer la recette')).toBeOnTheScreen()
  })
})
