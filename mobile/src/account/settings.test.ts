import { Appearance } from 'react-native'
import { describe, expect, it, vi } from 'vitest'

import { applyStoredTheme, DEFAULT_SETTINGS } from './settings'
import { storeSettings } from './stored-settings'

describe(applyStoredTheme, () => {
  it('should apply the theme kept on the device', () => {
    expect.assertions(1)

    const setColorScheme = vi.spyOn(Appearance, 'setColorScheme')

    storeSettings({ ...DEFAULT_SETTINGS, theme: 'dark' })
    applyStoredTheme()

    expect(setColorScheme).toHaveBeenLastCalledWith('dark')
  })

  it('should follow the system on a fresh install', () => {
    expect.assertions(1)

    const setColorScheme = vi.spyOn(Appearance, 'setColorScheme')

    applyStoredTheme()

    expect(setColorScheme).toHaveBeenLastCalledWith('auto')
  })
})
