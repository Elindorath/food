import { describe, expect, it } from 'vitest'

import { DEFAULT_SETTINGS } from '@/account/settings'
import { storeSettings } from '@/account/stored-settings'
import { fireEvent, screen, waitFor, within } from '@/test-utilities'

import { renderNavigator, tabState } from '../render-navigator'

import { ShoppingListRoute } from './shopping-list-route'
import { bodiesTo, LEEK_ID, leeks, LEMON_ID, MEAL_ID, noContent, refusal, SALT_ID, stubApi } from './shopping-list-stub'

const renderRoute = async () => {
  await renderNavigator({ initialState: tabState('shoppingList') })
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

  it('should put an item back and say so when its check is refused', async () => {
    expect.assertions(2)

    stubApi({ [`PUT /me/shopping-items/${LEEK_ID}/checked`]: refusal })

    await renderRoute()
    await fireEvent.press(await screen.findByRole('checkbox', { name: /Poireau/u }))

    await expect(screen.findByText('Modification refusée : Poireau')).resolves.toBeOnTheScreen()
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
        return Response.json({ items: [{ id: LEMON_ID, name: 'Citron', defaultAisleCode: 'produce', defaultUnitCode: 'piece' }], nextCursor: null })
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
        return Response.json({ items: [leeks], stocked: [
          { ingredientId: LEMON_ID, name: 'Citron', aisleCode: 'produce' },
          { ingredientId: SALT_ID, name: 'Sel', aisleCode: 'spices' },
        ] })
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
        return Response.json(isPutAway ? { items: [], stocked: [{ ingredientId: LEEK_ID, name: 'Poireau', aisleCode: 'produce' }] } : { items: [{ ...leeks, status: 'CHECKED' }], stocked: [] })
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

  it('should show the quantities in the chosen unit system, and put the exact ones away', async () => {
    expect.assertions(2)

    storeSettings({ ...DEFAULT_SETTINGS, unitSystem: 'imperial' })

    const [need] = leeks.needs
    const fetchStub = stubApi({
      'POST /me/shopping-list/put-away': noContent,
      'GET /me/shopping-list': () => {
        return Response.json({ items: [{ ...leeks, needs: [{ ...need, quantity: 500, unitCode: 'g' }], quantity: 500, status: 'CHECKED', unitCode: 'g' }], stocked: [] })
      },
    })

    await renderRoute()

    // In the list and in « Ranger les courses ».
    await expect(screen.findAllByText('18 oz')).resolves.toHaveLength(2)

    await fireEvent.press(screen.getByText('Ranger dans le stock'))
    await screen.findByText('Frigo')
    await fireEvent.press(screen.getByText('Ranger (1)'))

    await waitFor(async () => {
      await expect(bodiesTo(fetchStub, 'POST /me/shopping-list/put-away')).resolves.toMatchObject([
        { items: [{ needs: [{ quantity: 500, unitCode: 'g' }], quantity: 500, unitCode: 'g' }] },
      ])
    })
  })

  it('should bring the cart back and say so when putting it away is refused', async () => {
    expect.assertions(2)

    stubApi({
      'POST /me/shopping-list/put-away': refusal,
      'GET /me/shopping-list': () => {
        return Response.json({ items: [{ ...leeks, status: 'CHECKED' }], stocked: [] })
      },
    })

    await renderRoute()
    await fireEvent.press(await screen.findByText('Ranger dans le stock'))
    await fireEvent.press(screen.getByText('Ranger (1)'))

    await expect(screen.findByText('Modification refusée : Poireau')).resolves.toBeOnTheScreen()
    expect(screen.getByText('Dans le panier')).toBeOnTheScreen()
  })
})
