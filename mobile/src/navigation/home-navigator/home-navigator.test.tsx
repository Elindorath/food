import { i18n } from '@lingui/core'
import { Appearance } from 'react-native'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { fireEvent, screen } from '@/test-utilities'

import { stubEmptyHomeApi } from '../home-route/home-stub'
import { renderNavigator, tabState } from '../render-navigator'

describe('HomeNavigator', () => {
  it('should link the welcome panels of the home to their tab or form', async () => {
    expect.assertions(3)

    stubEmptyHomeApi()

    await renderNavigator()
    await fireEvent.press(await screen.findByText('Ouvrir le planning'))

    expect(screen.getByRole('tab', { name: 'Planning', selected: true })).toBeVisible()

    await fireEvent.press(screen.getByRole('tab', { name: 'Accueil' }))
    await fireEvent.press(screen.getByText('Ouvrir le stock'))

    expect(screen.getByRole('tab', { name: 'Stock', selected: true })).toBeVisible()

    await fireEvent.press(screen.getByRole('tab', { name: 'Accueil' }))
    await fireEvent.press(screen.getByText('Ajouter une recette'))

    expect(screen.getByPlaceholderText('Ex. Cookies aux pépites de chocolat')).toBeVisible()
  })

  it('should open the account from the avatar', async () => {
    expect.assertions(1)

    await renderNavigator()
    await fireEvent.press(screen.getByLabelText('Compte'))

    expect(screen.getByText('Préférences culinaires')).toBeVisible()
  })

  it('should share the chosen settings between the account screens', async () => {
    expect.assertions(1)

    await renderNavigator({ initialState: tabState('home', 'homeRoot', 'account', 'theme') })
    await fireEvent.press(screen.getByText('Sombre'))
    await fireEvent.press(screen.getByLabelText('Retour'))

    expect(screen.getByText('Sombre')).toBeVisible()
  })

  it('should apply the chosen theme to the app, and follow the system again', async () => {
    expect.assertions(3)

    const setColorScheme = vi.spyOn(Appearance, 'setColorScheme')

    await renderNavigator({ initialState: tabState('home', 'homeRoot', 'account', 'theme') })

    expect(setColorScheme).toHaveBeenLastCalledWith('auto')

    await fireEvent.press(screen.getByText('Sombre'))

    expect(setColorScheme).toHaveBeenLastCalledWith('dark')

    await fireEvent.press(screen.getByText('Système'))

    expect(setColorScheme).toHaveBeenLastCalledWith('auto')
  })

  it('should switch the app to the chosen language', async () => {
    expect.assertions(5)

    onTestFinished(() => {
      i18n.activate('fr')
    })

    await renderNavigator({ initialState: tabState('home', 'homeRoot', 'account', 'language') })

    expect(screen.getByRole('button', { name: /Langue de l’iPhone/u, selected: true })).toBeVisible()
    expect(screen.getByText('Français en ce moment')).toBeVisible()
    expect(screen.getByText('Anglais')).toBeVisible()

    await fireEvent.press(screen.getByText('English'))

    expect(i18n.locale).toBe('en')

    await fireEvent.press(screen.getByLabelText('Back'))

    expect(screen.getByText('English')).toBeVisible()
  })
})
