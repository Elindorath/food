import { msg, select } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createContext, use, useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { Appearance } from 'react-native'

import { DEFAULT_SERVINGS } from '@/components/recipe/recipe-form'
import { seasonMatchOptions } from '@/components/search/season-filter'
import { deviceLocale, isLocale, measurementSystem } from '@/i18n'
import { apiNow } from '@/services/api/api-now'
import { device } from '@/utils/device'

import { readStoredSettings, storeSettings } from './stored-settings'

import type { I18n, MessageDescriptor } from '@lingui/core'
import type { ReactNode } from 'react'

import type { SeasonPreference } from '@/components/search/season-filter'
import type { Locale } from '@/i18n'

type AvoidedIngredient = {
  id: string;
  name: string;
}

type Diet = 'omnivore' | 'pescatarian' | 'vegan' | 'vegetarian'

type LanguagePreference = 'system' | Locale

type Option<Value extends string> = {
  label: string;
  value: Value;
  caption?: string;
}

/** An Option whose texts are translated when read, with translateOptions. */
type OptionMessages<Value extends string> = {
  label: MessageDescriptor;
  value: Value;
  caption?: MessageDescriptor;
}

type Reminder = {
  daysBefore: number;
  enabled: boolean;

  /** Hour of the daily summary, 0 to 23. */
  hour: number;
}

type Restriction = 'glutenFree' | 'lactoseFree'

/** What the account and the device still have to tell each other about the zone and the season. */
type SearchPreferencesSync = {
  /** Time of the last change the account does not have yet. */
  changedAt?: string;

  /** The last account the preferences were read from. */
  userId?: string;
}

type Settings = {
  avoidedIngredients: AvoidedIngredient[];
  climateZoneCode: string;
  defaultServings: number;
  diet: Diet;
  language: LanguagePreference;
  reminder: Reminder;
  restrictions: Restriction[];
  searchPreferencesSync: SearchPreferencesSync;
  seasonPreference: SeasonPreference;
  theme: ThemePreference;
  unitSystem: UnitSystem;
}

type ThemePreference = 'dark' | 'light' | 'system'

type UnitSystem = 'imperial' | 'metric'

const translateOptions = <Value extends string>(i18n: I18n, options: Array<OptionMessages<Value>>): Array<Option<Value>> => {
  return options.map(({ caption, label, value }) => {
    return { caption: caption && i18n._(caption), label: i18n._(label), value }
  })
}

const DIETS: Array<OptionMessages<Diet>> = [
  { label: msg`Omnivore`, value: 'omnivore' },
  { label: msg`Pescétarien`, value: 'pescatarian' },
  { label: msg`Végétarien`, value: 'vegetarian' },
  { label: msg`Végétalien`, value: 'vegan' },
]

const RESTRICTIONS: Array<OptionMessages<Restriction>> = [
  { label: msg`Sans gluten`, value: 'glutenFree' },
  { label: msg`Sans lactose`, value: 'lactoseFree' },
]

const UNIT_SYSTEMS: Array<OptionMessages<UnitSystem>> = [
  { caption: msg`g, kg, ml, l`, label: msg`Métrique`, value: 'metric' },
  { caption: msg`oz, lb, fl oz, cup`, label: msg`Impérial`, value: 'imperial' },
]

const THEMES: Array<OptionMessages<ThemePreference>> = [
  {
    caption: msg`${select(device, {
      ipad: 'Suit le réglage de l’iPad',
      iphone: 'Suit le réglage de l’iPhone',
      other: 'Suit le réglage de l’appareil',
    })}`,
    label: msg`Système`,
    value: 'system',
  },
  { label: msg`Clair`, value: 'light' },
  { label: msg`Sombre`, value: 'dark' },
]

/** Each language under its own name, then under its name in the active locale. */
const LANGUAGES: { [L in Locale]: { endonym: string; name: MessageDescriptor; } } = {
  en: { name: msg`Anglais`, endonym: 'English' },
  fr: { name: msg`Français`, endonym: 'Français' },
}

const dietOptions = (i18n: I18n) => {
  return translateOptions(i18n, DIETS)
}

const languageOptions = (i18n: I18n): Array<Option<LanguagePreference>> => {
  const deviceLanguage = i18n._(LANGUAGES[deviceLocale()].name)
  const locales = Object.keys(LANGUAGES).filter(isLocale)

  return [
    {
      caption: i18n._(msg`${deviceLanguage} en ce moment`),
      label: i18n._(msg`${select(device, { ipad: 'Langue de l’iPad', iphone: 'Langue de l’iPhone', other: 'Langue de l’appareil' })}`),
      value: 'system',
    },
    ...locales.map((locale) => {
      const { name, endonym } = LANGUAGES[locale]
      const translatedName = i18n._(name)

      return { caption: translatedName === endonym ? undefined : translatedName, label: endonym, value: locale }
    }),
  ]
}

const localeOf = (language: LanguagePreference): Locale => {
  return language === 'system' ? deviceLocale() : language
}

const restrictionOptions = (i18n: I18n) => {
  return translateOptions(i18n, RESTRICTIONS)
}

/** « Toutes saisons », then the season filters. */
const seasonPreferenceOptions = (i18n: I18n): Array<Option<SeasonPreference>> => {
  return [{ label: i18n._(msg`Toutes saisons`), value: 'any' }, ...seasonMatchOptions(i18n)]
}

const themeOptions = (i18n: I18n) => {
  return translateOptions(i18n, THEMES)
}

const unitSystemOptions = (i18n: I18n) => {
  return translateOptions(i18n, UNIT_SYSTEMS)
}

const DEFAULT_SETTINGS: Settings = {
  avoidedIngredients: [],
  climateZoneCode: 'FR',
  defaultServings: DEFAULT_SERVINGS,
  diet: 'omnivore',
  language: 'system',
  reminder: { daysBefore: 3, enabled: true, hour: 17 },
  restrictions: [],
  searchPreferencesSync: {},
  seasonPreference: 'any',
  theme: 'system',
  // British recipes weigh in grams: only US customary units call for imperial.
  unitSystem: measurementSystem === 'us' ? 'imperial' : 'metric',
}

type SettingsContextValue = {
  /** Changes the settings from their latest value, without sending the change to the account. */
  changeSettings: (change: (current: Settings) => Settings) => void;
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
}

/** Applies the theme kept on the device, for the screens to never show in another one. */
const applyStoredTheme = () => {
  applyTheme(readStoredSettings(DEFAULT_SETTINGS).theme)
}

/** Sets the color scheme of the app, which the design system, the status bar, the keyboard and the native pickers follow. */
const applyTheme = (theme: ThemePreference) => {
  Appearance.setColorScheme(theme === 'system' ? 'auto' : theme)
}

/** Whether the account keeps one of the changed settings too. */
const isSynced = (patch: Partial<Settings>) => {
  return patch.climateZoneCode !== undefined || patch.seasonPreference !== undefined
}

const labelOf = <Value extends string>(options: Array<Option<Value>>, value: Value) => {
  return options.find((option) => {
    return option.value === value
  })?.label ?? ''
}

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined)

SettingsContext.displayName = 'SettingsContext'

/** Keeps the settings on the device; of the display settings, applies the language and the theme. */
const SettingsProvider = ({ children }: { readonly children: ReactNode; }) => {
  const { i18n } = useLingui()
  const [settings, setSettings] = useState(() => {
    return readStoredSettings(DEFAULT_SETTINGS)
  })

  const changeSettings = useCallback((change: (current: Settings) => Settings) => {
    const next = change(readStoredSettings(DEFAULT_SETTINGS))

    storeSettings(next)
    setSettings(next)
  }, [])

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    changeSettings((current) => {
      const searchPreferencesSync = isSynced(patch) ? { ...current.searchPreferencesSync, changedAt: apiNow() } : current.searchPreferencesSync

      return { ...current, ...patch, searchPreferencesSync }
    })
  }, [changeSettings])

  // Before the first paint, so the screens never show in another language than the chosen one.
  useLayoutEffect(() => {
    const locale = localeOf(settings.language)

    if (i18n.locale !== locale) {
      i18n.activate(locale)
    }
  }, [i18n, settings.language])

  useLayoutEffect(() => {
    applyTheme(settings.theme)
  }, [settings.theme])

  const value = useMemo(() => {
    return { changeSettings, settings, updateSettings }
  }, [changeSettings, settings, updateSettings])

  return (
    <SettingsContext value={value}>
      {children}
    </SettingsContext>
  )
}

const useSettings = () => {
  const context = use(SettingsContext)

  if (context === undefined) {
    throw new Error('useSettings must be used inside a SettingsProvider')
  }

  return context
}

export {
  applyStoredTheme,
  DEFAULT_SETTINGS,
  dietOptions,
  labelOf,
  languageOptions,
  localeOf,
  restrictionOptions,
  seasonPreferenceOptions,
  SettingsProvider,
  themeOptions,
  translateOptions,
  unitSystemOptions,
  useSettings,
}
export type { AvoidedIngredient, Diet, LanguagePreference, Option, OptionMessages, Reminder, Restriction, SearchPreferencesSync, Settings, ThemePreference, UnitSystem }
