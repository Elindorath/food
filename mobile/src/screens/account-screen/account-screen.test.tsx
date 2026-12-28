import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_SETTINGS } from '@/account/settings'
import { fireEvent, render, screen } from '@/test-utilities'

import { AccountScreen } from './account-screen'

const profile = {
  name: 'Joachim Martin',
  email: 'joachim.martin@exemple.fr',
  initials: 'JM',
}

describe(AccountScreen, () => {
  it('should invite to sign in while signed out', async () => {
    expect.assertions(3)

    const onSignIn = vi.fn<() => void>()

    await render(<AccountScreen onSignIn={onSignIn} settings={DEFAULT_SETTINGS} version="1.0.0" />)
    await fireEvent.press(screen.getByText('Se connecter ou créer un compte'))

    expect(screen.getByText('Effacer les données de cet iPhone')).toBeOnTheScreen()
    expect(screen.queryByText('Se déconnecter')).toBeNull()
    expect(onSignIn).toHaveBeenCalledExactlyOnceWith()
  })

  it('should sum up the current settings', async () => {
    expect.assertions(5)

    await render(
      <AccountScreen
        settings={{ ...DEFAULT_SETTINGS, avoidedIngredients: [{ id: 'i1', name: 'Arachide' }], diet: 'vegetarian' }}
        version="1.0.0"
      />,
    )

    expect(screen.getByText('Végétarien')).toBeOnTheScreen()
    expect(screen.getByText('Arachide')).toBeOnTheScreen()
    expect(screen.getByText('Métrique')).toBeOnTheScreen()
    expect(screen.getByText('17:00 · 3 jours')).toBeOnTheScreen()
    expect(screen.getByText('1.0.0')).toBeOnTheScreen()
  })

  it('should show the season preference and the climate zone', async () => {
    expect.assertions(2)

    await render(<AccountScreen climateZone="France métropolitaine" settings={{ ...DEFAULT_SETTINGS, seasonPreference: 'inSeason' }} version="1.0.0" />)

    expect(screen.getByText('De saison')).toBeOnTheScreen()
    expect(screen.getByText('France métropolitaine')).toBeOnTheScreen()
  })

  it('should show the profile once signed in', async () => {
    expect.assertions(3)

    await render(<AccountScreen profile={profile} settings={DEFAULT_SETTINGS} version="1.0.0" isSignedIn />)

    expect(screen.getByText('joachim.martin@exemple.fr')).toBeOnTheScreen()
    expect(screen.getByText('Se déconnecter')).toBeOnTheScreen()
    expect(screen.queryByText('Retrouvez votre cuisine partout')).toBeNull()
  })

  it('should delete the account once confirmed', async () => {
    expect.assertions(2)

    const onDeleteAccount = vi.fn<() => void>()

    await render(<AccountScreen onDeleteAccount={onDeleteAccount} profile={profile} settings={DEFAULT_SETTINGS} version="1.0.0" isSignedIn />)
    await fireEvent.press(screen.getByText('Supprimer le compte'))

    expect(onDeleteAccount).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByText('Supprimer'))

    expect(onDeleteAccount).toHaveBeenCalledExactlyOnceWith()
  })
})
