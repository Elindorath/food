import { i18n } from '@lingui/core'
import { getCalendars, getLocales } from 'expo-localization'

import { messages as en } from './locales/en/messages.po'
import { messages as fr } from './locales/fr/messages.po'

const catalogs = { en, fr }

type Locale = keyof typeof catalogs

/** First device language the app supports, French otherwise. */
const deviceLocale = (): Locale => {
  return getLocales().map((locale) => {
    return locale.languageCode
  }).find(isLocale) ?? 'fr'
}

const isLocale = (code: string | null): code is Locale => {
  return code !== null && Object.hasOwn(catalogs, code)
}

const [preferredLocale] = getLocales()
const [calendar] = getCalendars()

/** The language with the device's region, e.g. « en-GB », for dates and numbers. */
const regionalLocale = (language: string) => {
  return preferredLocale.regionCode === null ? language : `${language}-${preferredLocale.regionCode}`
}

/** The device's measurement system: « us » for US customary units. */
const { measurementSystem } = preferredLocale

const HOUR_CYCLES = { false: 'h12', true: 'h23' } as const

/** The device's 12- or 24-hour clock, for times. */
const hourCycle = calendar.uses24hourClock === null ? undefined : HOUR_CYCLES[`${calendar.uses24hourClock}`]

i18n.load(catalogs)
i18n.activate(deviceLocale())

export { deviceLocale, hourCycle, isLocale, measurementSystem, regionalLocale }
export type { Locale }
