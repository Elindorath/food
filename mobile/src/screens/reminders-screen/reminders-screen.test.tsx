import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { RemindersScreen } from './reminders-screen'

import type { Reminder } from '@/account/settings'
import type { Device } from '@/utils/device'

const platform = vi.hoisted((): { device: Device; } => {
  return { device: 'iphone' }
})

vi.mock(import('@/utils/device'), () => {
  return { get device() {
    return platform.device
  } }
})

const reminder = { daysBefore: 3, enabled: true, hour: 17 }

describe(RemindersScreen, () => {
  it('should turn the reminder off', async () => {
    expect.assertions(1)

    const onChange = vi.fn<(value: Reminder) => void>()

    await render(<RemindersScreen onChange={onChange} value={reminder} />)
    await fireEvent.press(screen.getByRole('switch', { name: 'Rappel de péremption' }))

    expect(onChange).toHaveBeenCalledWith({ ...reminder, enabled: false })
  })

  it('should pick the hour from its sheet', async () => {
    expect.assertions(1)

    const onChange = vi.fn<(value: Reminder) => void>()

    await render(<RemindersScreen onChange={onChange} value={reminder} />)
    await fireEvent.press(screen.getByLabelText('Heure, 17:00'))
    await fireEvent.press(screen.getByText('18:00'))

    expect(onChange).toHaveBeenCalledWith({ ...reminder, hour: 18 })
  })

  it('should disable the reminder while notifications are refused', async () => {
    expect.assertions(2)

    const onOpenSystemSettings = vi.fn<() => void>()

    await render(<RemindersScreen onChange={vi.fn<(value: Reminder) => void>()} onOpenSystemSettings={onOpenSystemSettings} value={reminder} notificationsDenied />)
    await fireEvent.press(screen.getByText('Ouvrir les réglages'))

    expect(screen.getByRole('switch', { name: 'Rappel de péremption' })).toBeDisabled()
    expect(onOpenSystemSettings).toHaveBeenCalledExactlyOnceWith()
  })

  it('should name the Android settings', async () => {
    expect.assertions(2)

    platform.device = 'android'
    onTestFinished(() => {
      platform.device = 'iphone'
    })

    await render(<RemindersScreen onChange={vi.fn<(value: Reminder) => void>()} onOpenSystemSettings={vi.fn<() => void>()} value={reminder} notificationsDenied />)

    expect(screen.getByText('Autorisez les notifications de Food dans les paramètres de l’appareil pour recevoir les rappels.')).toBeOnTheScreen()
    expect(screen.getByText('Ouvrir les paramètres')).toBeOnTheScreen()
  })
})
