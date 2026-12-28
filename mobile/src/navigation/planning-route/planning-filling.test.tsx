import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { DEFAULT_SETTINGS } from '@/account/settings'
import { storeSettings } from '@/account/stored-settings'
import { fireEvent, screen, waitFor, within } from '@/test-utilities'

import { API_URL, problemResponse, recipe, renderPlanning, requestsTo, risotto, stubApi } from './planning-stub'

const CURRY_ID = '019b0f7e-0000-7000-8000-0000000000b2'

describe('planning filling', () => {
  it('should fill the slots without a main course within the food preferences, then undo it', async () => {
    expect.hasAssertions()

    storeSettings({ ...DEFAULT_SETTINGS, defaultServings: 3, diet: 'vegetarian' })

    const curry = { ...recipe, id: CURRY_ID, title: 'Curry' }
    const fetchStub = stubApi({
      'GET /recipes': () => {
        return Response.json({ items: [{ ...recipe, missingIngredientCount: null }, { ...curry, missingIngredientCount: null }], nextCursor: null, total: 2 })
      },
      'POST /me/meal-plan-entries': () => {
        return Response.json({ ...risotto, recipe: curry }, { status: 201 })
      },
    })

    await renderPlanning()
    await fireEvent.press(await screen.findByText('Remplir avec des plats'))

    // The risotto, already planned this week, is not planned again: one recipe is left for 13 slots.
    await expect(screen.findByText('1 plat ajouté au planning. Il manque des recettes pour 12 créneaux.')).resolves.toBeOnTheScreen()

    const { searchParams: searchParameters } = new URL(requestsTo(fetchStub, 'GET /recipes')[0]?.url ?? API_URL)

    expect(Object.fromEntries(searchParameters)).toStrictEqual({ diet: 'VEGETARIAN', dishTypeCodes: 'MAIN', limit: '100' })

    const posts = requestsTo(fetchStub, 'POST /me/meal-plan-entries')
    const body = z.looseObject({ id: z.string() }).parse(await posts[0]?.json())

    expect(posts).toHaveLength(1)
    expect(body).toStrictEqual({ id: body.id, recipeId: CURRY_ID, date: '2099-01-05', servings: 3, slot: 'LUNCH' })

    const removalStub = stubApi({
      [`DELETE /me/meal-plan-entries/${body.id}`]: () => {
        return new Response(null, { status: 204 })
      },
    })

    await fireEvent.press(within(screen.getByTestId('filled-toast')).getByText('Annuler'))

    await waitFor(() => {
      expect(requestsTo(removalStub, `DELETE /me/meal-plan-entries/${body.id}`)).toHaveLength(1)
    })
  })

  it('should say that no recipe is left to fill the slots with', async () => {
    expect.assertions(2)

    stubApi({
      'GET /recipes': () => {
        return Response.json({ items: [], nextCursor: null, total: 0 })
      },
    })

    await renderPlanning()
    await fireEvent.press(await screen.findByText('Remplir avec des plats'))

    await expect(screen.findByText('Aucun autre plat ne correspond à vos préférences.')).resolves.toBeOnTheScreen()
    expect(within(screen.getByTestId('filled-toast')).queryByText('Annuler')).toBeNull()
  })

  it('should say so when the slots cannot be filled', async () => {
    expect.assertions(1)

    stubApi({
      'POST /me/meal-plan-entries': problemResponse,
      'GET /recipes': () => {
        return Response.json({ items: [{ ...recipe, id: CURRY_ID, missingIngredientCount: null }], nextCursor: null, total: 1 })
      },
    })

    await renderPlanning()
    await fireEvent.press(await screen.findByText('Remplir avec des plats'))

    await expect(screen.findByText("Le planning n'a pas pu être modifié. Vérifiez la connexion et réessayez.")).resolves.toBeOnTheScreen()
  })
})
