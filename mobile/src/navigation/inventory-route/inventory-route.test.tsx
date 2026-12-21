import { describe, expect, it } from 'vitest'

import { fireEvent, screen, within } from '@/test-utilities'

import { renderNavigator, tabState } from '../render-navigator'

import { InventoryRoute } from './inventory-route'

const addItem = async (name: string) => {
  await fireEvent.changeText(screen.getByLabelText('Ajouter au stock'), name)
  await fireEvent.press(screen.getByText(`Créer « ${name} »`))
  await fireEvent.press(screen.getByText('Ajouter'))
}

const renderRoute = async () => {
  await renderNavigator({ initialState: tabState('inventory') })
}

describe(InventoryRoute, () => {
  it('should open the shopping list from the empty stock', async () => {
    expect.assertions(1)

    await renderRoute()
    await fireEvent.press(screen.getByText('Ouvrir les courses'))

    expect(screen.getByRole('tab', { name: 'Courses', selected: true })).toBeVisible()
  })

  it('should keep the added items', async () => {
    expect.assertions(3)

    await renderRoute()
    await addItem('Basilic')

    expect(screen.getByRole('header', { name: 'Placard' })).toBeOnTheScreen()
    expect(screen.getByText('Basilic')).toBeOnTheScreen()
    expect(screen.queryByText('Votre stock est vide')).toBeNull()
  })

  it('should restore a removed item at its place', async () => {
    expect.assertions(3)

    await renderRoute()
    await addItem('Basilic')
    await addItem('Citron')
    await fireEvent.press(screen.getByText('Basilic'))
    await fireEvent.press(screen.getByText('Retirer du stock'))

    expect(screen.queryByText('Basilic')).toBeNull()

    await fireEvent.press(within(screen.getByTestId('removed-toast')).getByText('Annuler'))

    const names = screen.getAllByText(/^(?:Basilic|Citron)$/u)

    expect(names[0]).toHaveTextContent('Basilic')
    expect(names[1]).toHaveTextContent('Citron')
  })
})
