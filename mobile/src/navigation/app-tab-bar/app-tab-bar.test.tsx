import { describe, expect, it } from 'vitest'

import { fireEvent, screen } from '@/test-utilities'

import { stubEmptyHomeApi } from '../home-route/home-stub'
import { renderNavigator, tabState } from '../render-navigator'

import { AppTabBar } from './app-tab-bar'

describe(AppTabBar, () => {
  it('should mark the focused tab as selected', async () => {
    expect.assertions(2)

    await renderNavigator()

    expect(screen.getByRole('tab', { name: 'Accueil', selected: true })).toBeVisible()
    expect(screen.getByRole('tab', { name: 'Stock', selected: false })).toBeVisible()
  })

  it('should navigate to another tab', async () => {
    expect.assertions(2)

    stubEmptyHomeApi()

    await renderNavigator()
    await fireEvent.press(screen.getByRole('tab', { name: 'Stock' }))

    expect(screen.getByRole('tab', { name: 'Stock', selected: true })).toBeVisible()
    expect(screen.getByLabelText('Ajouter au stock')).toBeVisible()
  })

  it('should bring the focused tab back to its first screen when pressed again', async () => {
    expect.assertions(2)

    stubEmptyHomeApi()

    await renderNavigator({ initialState: tabState('home', 'homeRoot', 'account') })
    await fireEvent.press(screen.getByRole('tab', { name: 'Accueil' }))

    await expect(screen.findByText('Ajouter une recette')).resolves.toBeVisible()
    expect(screen.getByRole('tab', { name: 'Accueil', selected: true })).toBeVisible()
  })
})
