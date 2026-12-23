import { describe, expect, it } from 'vitest'

import { listIngredientsQueryKey } from '@/services/api/gen/hooks/useListIngredients'
import { shoppingListsKey } from '@/services/api/shopping-lists'
import { fireEvent, instantAt, screen, setOnline, waitFor } from '@/test-utilities'

import { createQueryClient, renderNavigator, tabState } from '../render-navigator'

import { ShoppingListRoute } from './shopping-list-route'
import { bodiesTo, LEEK_ID, leeks, LEMON_ID, noContent, stubApi } from './shopping-list-stub'

/** Long enough for the first two tries of a change, a second apart. */
const RETRY_MS = 3_000

/** What the changes sent so far do, e.g. "checked". */
const changesSent = (fetchStub: ReturnType<typeof stubApi>) => {
  return fetchStub.mock.calls.filter(([{ method }]) => {
    return method === 'PUT'
  }).map(([{ url }]) => {
    const { pathname } = new URL(url)

    return pathname.split('/').at(-1)
  })
}

const renderRoute = async () => {
  await renderNavigator({ initialState: tabState('shoppingList') })
}

describe(ShoppingListRoute, () => {
  it('should check an item offline and send it once the network is back', async () => {
    expect.hasAssertions()

    const route = `PUT /me/shopping-items/${LEEK_ID}/checked`
    const fetchStub = stubApi({ [route]: noContent })

    await renderRoute()
    await screen.findByText('Poireau')
    await setOnline(false)
    await fireEvent.press(screen.getByRole('checkbox', { name: /Poireau/u }))

    await expect(screen.findByText('Dans le panier')).resolves.toBeOnTheScreen()
    expect(screen.getByText(/^Hors ligne · liste du/u)).toBeOnTheScreen()
    await expect(bodiesTo(fetchStub, route)).resolves.toStrictEqual([])

    await setOnline(true)

    await waitFor(async () => {
      await expect(bodiesTo(fetchStub, route)).resolves.toMatchObject([{ checked: true }])
    })
  })

  it('should add an ingredient already read offline, and check it, before the network is back', async () => {
    expect.assertions(3)

    const queryClient = createQueryClient()
    const added = `PUT /me/shopping-items/${LEMON_ID}/added`
    const fetchStub = stubApi({ [`PUT /me/shopping-items/${LEMON_ID}/checked`]: noContent, [added]: noContent })

    queryClient.setQueryData([...listIngredientsQueryKey({ query: { ids: [LEMON_ID] } }), 'all'], [
      { id: LEMON_ID, name: 'Citron', defaultAisleCode: 'produce', defaultUnitCode: 'piece', unitCodes: ['piece'] },
    ])

    await renderNavigator({ initialState: tabState('shoppingList'), queryClient })
    await screen.findByText('Poireau')
    await setOnline(false)
    await fireEvent.changeText(screen.getByLabelText('Ajouter un article'), 'cit')
    await fireEvent.press(await screen.findByText('Citron'))
    await fireEvent.press(await screen.findByRole('checkbox', { name: /Citron/u }))

    await expect(screen.findByText('Dans le panier')).resolves.toBeOnTheScreen()
    await expect(bodiesTo(fetchStub, added)).resolves.toStrictEqual([])

    await setOnline(true)

    await waitFor(() => {
      expect(changesSent(fetchStub)).toStrictEqual(['added', 'checked'])
    })
  })

  it('should show the offline list while the API cannot be reached', async () => {
    expect.assertions(1)

    stubApi({
      [`PUT /me/shopping-items/${LEEK_ID}/checked`]: () => {
        throw new TypeError('Network request failed')
      },
    })

    await renderRoute()
    await fireEvent.press(await screen.findByRole('checkbox', { name: /Poireau/u }))

    await expect(screen.findByText(/^Hors ligne · liste du/u, {}, { timeout: RETRY_MS })).resolves.toBeOnTheScreen()
  })

  it('should not put the cart away offline', async () => {
    expect.assertions(1)

    stubApi({
      'GET /me/shopping-list': () => {
        return Response.json({ items: [{ ...leeks, status: 'CHECKED' }], stocked: [] })
      },
    })

    await renderRoute()
    await screen.findByText('Dans le panier')
    await setOnline(false)
    await fireEvent.press(screen.getByText('Ranger dans le stock'))

    expect(screen.getByText('Indisponible hors ligne')).toBeOnTheScreen()
  })

  it('should show the list read on another day when offline, with its date', async () => {
    expect.assertions(2)

    const queryClient = createQueryClient()

    queryClient.setQueryData(
      [...shoppingListsKey, { from: '2026-01-05', to: '2026-01-11' }],
      { items: [leeks], stocked: [] },
      { updatedAt: instantAt('2026-01-05T18:40').epochMilliseconds },
    )

    await setOnline(false)
    await renderNavigator({ initialState: tabState('shoppingList'), queryClient })

    expect(screen.getByText('Poireau')).toBeOnTheScreen()
    expect(screen.getByText('Hors ligne · liste du 5 janv., 18:40')).toBeOnTheScreen()
  })

  it('should show an error offline when it never read a list', async () => {
    expect.assertions(1)

    stubApi()

    await setOnline(false)
    await renderRoute()

    expect(screen.getByText('Impossible de charger la liste')).toBeOnTheScreen()
  })
})
