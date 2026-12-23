import { describe, expect, it } from 'vitest'

import { storage } from '@/utils/storage'

import { DEFAULT_SETTINGS } from './settings'
import { readStoredSettings, storeSettings } from './stored-settings'

describe('stored settings', () => {
  it('should give the defaults until settings are stored, then the stored ones', () => {
    expect(readStoredSettings(DEFAULT_SETTINGS)).toStrictEqual(DEFAULT_SETTINGS)

    const settings = { ...DEFAULT_SETTINGS, language: 'en' as const, reminder: { daysBefore: 2, enabled: false, hour: 8 } }

    storeSettings(settings)

    expect(readStoredSettings(DEFAULT_SETTINGS)).toStrictEqual(settings)
  })

  it('should give its default to each field missing or no longer valid', () => {
    storage.set('settings', JSON.stringify({ defaultServings: 6, diet: 'carnivore', reminder: { daysBefore: 3, enabled: true, hour: 25 } }))

    expect(readStoredSettings(DEFAULT_SETTINGS)).toStrictEqual({ ...DEFAULT_SETTINGS, defaultServings: 6 })
  })

  it('should give the defaults for a stored text that is not JSON', () => {
    storage.set('settings', '{')

    expect(readStoredSettings(DEFAULT_SETTINGS)).toStrictEqual(DEFAULT_SETTINGS)
  })
})
