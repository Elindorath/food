import { describe, expect, it } from 'vitest'

import { fireEvent, screen } from '@/test-utilities'

import { renderNavigator, tabState } from '../render-navigator'

import { ShoppingListRoute } from './shopping-list-route'

const addItem = async (name: string) => {
  await fireEvent.changeText(screen.getByLabelText('Ajouter un article'), name)
  await fireEvent.press(screen.getByText(`Créer « ${name} »`))
}

const renderRoute = async () => {
  await renderNavigator({ initialState: tabState('shoppingList') })
}

describe(ShoppingListRoute, () => {
  it('should open the planning from the empty list', async () => {
    expect.assertions(1)

    await renderRoute()
    await fireEvent.press(screen.getByText('Ouvrir le planning'))

    expect(screen.getByRole('tab', { name: 'Planning', selected: true })).toBeVisible()
  })

  it('should keep the items added by hand', async () => {
    expect.assertions(3)

    await renderRoute()
    await addItem('Basilic')

    expect(screen.getByText('Autres')).toBeOnTheScreen()
    expect(screen.getByText('Ajouté à la main')).toBeOnTheScreen()
    expect(screen.queryByText('Votre liste est vide')).toBeNull()
  })

  it('should restore a removed item at its place', async () => {
    expect.assertions(3)

    await renderRoute()
    await addItem('Basilic')
    await addItem('Citron')
    await fireEvent(screen.getByRole('checkbox', { name: /Basilic/u }), 'longPress')
    await fireEvent.press(screen.getByText('Retirer de la liste'))

    expect(screen.queryByRole('checkbox', { name: /Basilic/u })).toBeNull()

    await fireEvent.press(screen.getByText('Annuler'))

    const names = screen.getAllByText(/^(?:Basilic|Citron)$/u)

    expect(names[0]).toHaveTextContent('Basilic')
    expect(names[1]).toHaveTextContent('Citron')
  })

  it('should take the cart away once put away', async () => {
    expect.assertions(1)

    await renderRoute()
    await addItem('Basilic')
    await fireEvent.press(screen.getByRole('checkbox', { name: /Basilic/u }))
    await fireEvent.press(screen.getByText('Ranger dans le stock'))
    await fireEvent.press(screen.getByText('Ranger (1)'))

    expect(screen.getByText('Votre liste est vide')).toBeOnTheScreen()
  })
})
