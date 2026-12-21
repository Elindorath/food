import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_SETTINGS } from '@/account/settings'
import { fireEvent, render, screen } from '@/test-utilities'

import { AccountScreen } from './account-screen'

const profile = {
  name: 'Joachim Martin',
  email: 'joachim.martin@exemple.fr',
  household: { name: 'Maison', memberCount: 2 },
  initials: 'JM',
}

describe(AccountScreen, () => {
  it('should invite to sign in while signed out', async () => {
    expect.assertions(3)

    const onSignIn = vi.fn<() => void>()

    await render(<AccountScreen onSignIn={onSignIn} settings={DEFAULT_SETTINGS} version="1.0.0" />)
    await fireEvent.press(screen.getByText('Se connecter ou créer un compte'))

    expect(screen.getByText('Effacer les données de cet iPhone')).toBeOnTheScreen()
    expect(screen.queryByText('Foyer')).toBeNull()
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

  it('should show the profile and household once signed in', async () => {
    expect.assertions(3)

    await render(<AccountScreen profile={profile} settings={DEFAULT_SETTINGS} version="1.0.0" />)

    expect(screen.getByText('joachim.martin@exemple.fr')).toBeOnTheScreen()
    expect(screen.getByText('2 membres')).toBeOnTheScreen()
    expect(screen.queryByText('Synchronisez et partagez')).toBeNull()
  })

  it('should delete the account once confirmed', async () => {
    expect.assertions(2)

    const onDeleteAccount = vi.fn<() => void>()

    await render(<AccountScreen onDeleteAccount={onDeleteAccount} profile={profile} settings={DEFAULT_SETTINGS} version="1.0.0" />)
    await fireEvent.press(screen.getByText('Supprimer le compte'))

    expect(onDeleteAccount).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByText('Supprimer'))

    expect(onDeleteAccount).toHaveBeenCalledExactlyOnceWith()
  })
})
