import { PermissionStatus as Status } from 'expo'
import { getPermissionsAsync, requestPermissionsAsync } from 'expo-notifications'
import { Linking } from 'react-native'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { fireEvent, screen } from '@/test-utilities'

import { renderNavigator, tabState } from '../render-navigator'

import { RemindersRoute } from './reminders-route'

const REMINDERS = tabState('home', 'homeRoot', 'account', 'reminders')

describe(RemindersRoute, () => {
  it('should ask the system for the notifications when the reminders are turned on, then keep them on', async () => {
    expect.assertions(2)

    await renderNavigator({ initialState: REMINDERS })

    await fireEvent(await screen.findByRole('switch', { checked: false }), 'valueChange', true)

    expect(requestPermissionsAsync).toHaveBeenCalledExactlyOnceWith()
    await expect(screen.findByRole('switch', { checked: true })).resolves.toBeOnTheScreen()
  })

  it('should keep the reminders off when the system refuses the notifications', async () => {
    expect.assertions(1)

    vi.mocked(requestPermissionsAsync).mockResolvedValueOnce({ canAskAgain: false, expires: 'never', granted: false, status: Status.DENIED })

    await renderNavigator({ initialState: REMINDERS })
    await fireEvent(await screen.findByRole('switch'), 'valueChange', true)

    await expect(screen.findByText('Notifications désactivées')).resolves.toBeOnTheScreen()
  })

  it('should open the system settings from the banner once the notifications are refused', async () => {
    expect.assertions(2)

    vi.mocked(getPermissionsAsync).mockResolvedValueOnce({ canAskAgain: false, expires: 'never', granted: false, status: Status.DENIED })

    const openSettings = vi.spyOn(Linking, 'openSettings').mockResolvedValue()

    await renderNavigator({ initialState: REMINDERS })
    await fireEvent.press(await screen.findByText('Ouvrir les réglages'))

    expect(openSettings).toHaveBeenCalledExactlyOnceWith()
    expect(screen.getByRole('switch')).toBeDisabled()
  })

  it('should keep the chosen settings once the app starts again', async () => {
    expect.assertions(1)

    vi.mocked(getPermissionsAsync).mockResolvedValue({ canAskAgain: false, expires: 'never', granted: true, status: Status.GRANTED })
    onTestFinished(() => {
      vi.mocked(getPermissionsAsync).mockResolvedValue({ canAskAgain: true, expires: 'never', granted: false, status: Status.UNDETERMINED })
    })

    await renderNavigator({ initialState: REMINDERS })
    await fireEvent.press(await screen.findByRole('button', { name: /^Heure/u }))
    await fireEvent.press(screen.getByText('08:00'))

    await screen.unmount()

    await renderNavigator({ initialState: REMINDERS })

    await expect(screen.findByRole('button', { name: 'Heure, 08:00' })).resolves.toBeOnTheScreen()
  })
})
