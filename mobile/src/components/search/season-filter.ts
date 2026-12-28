import { msg } from '@lingui/core/macro'

import type { I18n } from '@lingui/core'

import type { SeasonMatchKey } from '@/services/api/gen/types/SeasonMatch'

type SeasonFilter = {
  match: SeasonMatch;
  period: SeasonPeriod;
}

/** `inSeason` leaves out the recipes without any seasonal ingredient, `notOutOfSeason` keeps them. */
type SeasonMatch = 'inSeason' | 'notOutOfSeason'

/** The current month, or the months of a season. */
type SeasonPeriod = 'autumn' | 'now' | 'spring' | 'summer' | 'winter'

/** The season filter a search starts from, `any` for none. */
type SeasonPreference = 'any' | SeasonMatch

const MATCH_KEYS: { [M in SeasonMatch]: SeasonMatchKey } = { inSeason: 'IN_SEASON', notOutOfSeason: 'NOT_OUT_OF_SEASON' }

/* eslint-disable @typescript-eslint/no-magic-numbers -- Months, 1 for January, in metropolitan France */
const SEASON_MONTHS: { [P in Exclude<SeasonPeriod, 'now'>]: number[] } = {
  autumn: [9, 10, 11],
  spring: [3, 4, 5],
  summer: [6, 7, 8],
  winter: [1, 2, 12],
}
/* eslint-enable @typescript-eslint/no-magic-numbers */

/** @returns e.g. « De saison » for the current month, « De saison · hiver » for a season */
const formatSeason = (i18n: I18n, { match, period }: SeasonFilter) => {
  const matchLabel = labelIn(seasonMatchOptions(i18n), match)

  return period === 'now' ? matchLabel : `${matchLabel} · ${labelIn(seasonPeriodOptions(i18n), period).toLocaleLowerCase(i18n.locale)}`
}

const labelIn = <Value extends string>(options: Array<{ label: string; value: Value; }>, value: Value) => {
  return options.find((option) => {
    return option.value === value
  })?.label ?? value
}

/** What the preference or the filter keeps, in a sentence. */
const seasonCaption = (i18n: I18n, preference: SeasonPreference) => {
  const captions: { [P in SeasonPreference]: string } = {
    any: i18n._(msg`Les recettes sont proposées toute l’année.`),
    inSeason: i18n._(msg`Au moins un ingrédient de saison, et aucun hors saison.`),
    notOutOfSeason: i18n._(msg`Aucun ingrédient hors saison. Les recettes sans ingrédient saisonnier sont gardées.`),
  }

  return captions[preference]
}

const seasonMatchOptions = (i18n: I18n): Array<{ label: string; value: SeasonMatch; }> => {
  return [
    { label: i18n._(msg`De saison`), value: 'inSeason' },
    { label: i18n._(msg`Rien hors saison`), value: 'notOutOfSeason' },
  ]
}

/** The preference as a filter, for the current month. */
const seasonOf = (preference: SeasonPreference): SeasonFilter | undefined => {
  return preference === 'any' ? undefined : { match: preference, period: 'now' }
}

const seasonPeriodOptions = (i18n: I18n): Array<{ label: string; value: SeasonPeriod; }> => {
  return [
    { label: i18n._(msg`En ce moment`), value: 'now' },
    { label: i18n._(msg`Printemps`), value: 'spring' },
    { label: i18n._(msg`Été`), value: 'summer' },
    { label: i18n._(msg`Automne`), value: 'autumn' },
    { label: i18n._(msg`Hiver`), value: 'winter' },
  ]
}

/** The preference as the API keeps it, null for none. */
const toSeasonMatchKey = (preference: SeasonPreference) => {
  return preference === 'any' ? null : MATCH_KEYS[preference]
}

/** The preference the API keeps as `seasonMatch`. */
const toSeasonPreference = (seasonMatch: SeasonMatchKey | null): SeasonPreference => {
  if (seasonMatch === null) {
    return 'any'
  }

  return seasonMatch === MATCH_KEYS.inSeason ? 'inSeason' : 'notOutOfSeason'
}

/** The parameters of `GET /recipes` that apply the filter; the device gives the current month, which the API ignores. */
const toSeasonQuery = ({ match, period }: SeasonFilter) => {
  return {
    seasonMatch: MATCH_KEYS[match],
    seasonMonths: period === 'now' ? [Temporal.Now.plainDateISO().month] : SEASON_MONTHS[period],
  }
}

export { formatSeason, seasonCaption, seasonMatchOptions, seasonOf, seasonPeriodOptions, toSeasonMatchKey, toSeasonPreference, toSeasonQuery }
export type { SeasonFilter, SeasonMatch, SeasonPeriod, SeasonPreference }
