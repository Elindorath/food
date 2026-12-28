import * as z from 'zod'

import { isLocale } from '@/i18n'
import { parseJson } from '@/utils/parse-json'
import { storage } from '@/utils/storage'

import type { LanguagePreference, Settings } from './settings'

const SETTINGS_KEY = 'settings'
const LAST_HOUR = 23

/** The settings kept on the device, completed with `defaults`. */
const readStoredSettings = (defaults: Settings): Settings => {
  const stored = storage.getString(SETTINGS_KEY)

  if (stored === undefined) {
    return defaults
  }

  const parsed = settingsSchema(defaults).safeParse(parseJson(stored))

  return parsed.success ? parsed.data : defaults
}

/** The stored settings, each field that is missing or no longer parses taking its value in `defaults`. */
const settingsSchema = (defaults: Settings) => {
  return z.object({
    avoidedIngredients: z.array(z.object({ id: z.string(), name: z.string() })).catch(defaults.avoidedIngredients),
    climateZoneCode: z.string().min(1)
      .catch(defaults.climateZoneCode),
    defaultServings: z.int().positive().catch(defaults.defaultServings),
    diet: z.enum(['omnivore', 'pescatarian', 'vegan', 'vegetarian']).catch(defaults.diet),
    language: z.custom<LanguagePreference>((value) => {
      return value === 'system' || (typeof value === 'string' && isLocale(value))
    }, { error: 'Unknown language' }).catch(defaults.language),
    reminder: z.object({
      daysBefore: z.int().positive(),
      enabled: z.boolean(),
      hour: z.int().min(0).max(LAST_HOUR),
    }).catch(defaults.reminder),
    restrictions: z.array(z.enum(['glutenFree', 'lactoseFree'])).catch(defaults.restrictions),
    searchPreferencesSync: z.object({ userId: z.string().optional(), changedAt: z.string().optional() }).catch(defaults.searchPreferencesSync),
    seasonPreference: z.enum(['any', 'inSeason', 'notOutOfSeason']).catch(defaults.seasonPreference),
    theme: z.enum(['dark', 'light', 'system']).catch(defaults.theme),
    unitSystem: z.enum(['imperial', 'metric']).catch(defaults.unitSystem),
  }) satisfies z.ZodType<Settings>
}

const storeSettings = (settings: Settings) => {
  storage.set(SETTINGS_KEY, JSON.stringify(settings))
}

export { readStoredSettings, storeSettings }
