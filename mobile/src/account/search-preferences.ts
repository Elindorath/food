import { msg, ph } from '@lingui/core/macro'

import type { I18n } from '@lingui/core'

import type { Settings } from './settings'

/** The settings a search starts from. */
type SearchedPreferences = Pick<Settings, 'avoidedIngredients' | 'climateZoneCode' | 'diet' | 'restrictions' | 'seasonPreference'>

/** Most ingredients to avoid, as many as a search sends. */
const MAX_AVOIDED_INGREDIENTS = 20

/** @returns e.g. « Sans beurre » */
const formatAvoidedIngredient = (i18n: I18n, name: string) => {
  const ingredient = name.charAt(0).toLocaleLowerCase(i18n.locale) + name.slice(1)

  return i18n._(msg`Sans ${ph({ ingredient })}`)
}

export { formatAvoidedIngredient, MAX_AVOIDED_INGREDIENTS }
export type { SearchedPreferences }
