import { msg, ph } from '@lingui/core/macro'

import { formatAvoidedIngredient } from '@/account/search-preferences'
import { dietOptions, labelOf, restrictionOptions } from '@/account/settings'

import { formatSeason, seasonOf, toSeasonQuery } from './season-filter'

import type { InputChipTone } from '@food/design-system'
import type { I18n } from '@lingui/core'

import type { SearchedPreferences } from '@/account/search-preferences'
import type { AvoidedIngredient, Diet, Restriction } from '@/account/settings'
import type { AllergenCodeKey } from '@/services/api/gen/types/AllergenCode'
import type { DietKey } from '@/services/api/gen/types/Diet'
import type { SeasonMatchKey } from '@/services/api/gen/types/SeasonMatch'

import type { SeasonFilter } from './season-filter'

/** One active filter, as a chip of the filter row; `remove` gives the filters without it. */
type ActiveFilter = {
  isPreference: boolean;
  key: string;
  label: string;
  remove: (filters: RecipeFilters) => RecipeFilters;
  tone?: InputChipTone;
}

type DishTypeLabel = {
  code: string;
  label: string;
}

type FilterIngredient = AvoidedIngredient

/** The parameters of `GET /recipes` that apply the filters. */
type RecipeFilterQuery = {
  climateZoneCode?: string;
  diet?: DietKey;
  dishTypeCodes?: string[];
  excludedAllergens?: [AllergenCodeKey, ...AllergenCodeKey[]];
  excludedIngredientIds?: string[];
  maxDifficulty?: number;
  maxTotalDuration?: string;
  minRating?: number;
  requiredIngredientIds?: string[];
  seasonMatch?: SeasonMatchKey;
  seasonMonths?: number[];
}

/** The filters of the Filtres panel; `maxTotalMinutes` and `maxDifficulty` at their maximum filter nothing. */
type RecipeFilters = {
  avoidedIngredients: FilterIngredient[];

  /** The zone of the season, which the panel does not change. */
  climateZoneCode: string;
  diet: Diet;
  dishTypeCodes: string[];
  maxDifficulty: number;
  maxTotalMinutes: number;
  minRating: MinRating | undefined;
  requiredIngredients: FilterIngredient[];
  restrictions: Restriction[];
  season: SeasonFilter | undefined;
}

const TOTAL_MINUTES = { max: 180, min: 5, step: 5 }

const MAX_DIFFICULTY = 5

// eslint-disable-next-line @typescript-eslint/no-magic-numbers -- The ratings the panel offers, the best last
const MIN_RATINGS = [3, 4, 5] as const

type MinRating = typeof MIN_RATINGS[number]

/** The shortcut « ≤ 30 min ». */
const QUICK_MINUTES = 30

const DIET_KEYS: { [D in Exclude<Diet, 'omnivore'>]: DietKey } = { pescatarian: 'PESCATARIAN', vegan: 'VEGAN', vegetarian: 'VEGETARIAN' }

const ALLERGENS: { [R in Restriction]: AllergenCodeKey } = { glutenFree: 'GLUTEN', lactoseFree: 'LACTOSE' }

type ActiveFilterContext = {
  i18n: I18n;
  preferences: SearchedPreferences;
  chosenIngredientIds?: string[];
  dishTypes?: DishTypeLabel[];
}

/**
 * The active filters in the order of the panel. A diet, restriction, season or ingredient to avoid the preferences set is a
 * preference; an ingredient to avoid among `chosenIngredientIds` is not avoided, so not shown.
 */
const activeFiltersOf = (filters: RecipeFilters, context: ActiveFilterContext): ActiveFilter[] => {
  return [
    ...dishTypeFiltersOf(filters, context),
    ...dietFiltersOf(filters, context),
    ...seasonFiltersOf(filters, context),
    ...durationFiltersOf(filters, context),
    ...ingredientFiltersOf(filters, context),
    ...levelFiltersOf(filters, context),
  ]
}

const dietFiltersOf = ({ diet, restrictions }: RecipeFilters, { i18n, preferences }: ActiveFilterContext) => {
  const dietFilters: ActiveFilter[] = diet === 'omnivore'
    ? []
    : [{
        isPreference: diet === preferences.diet,
        key: 'diet',
        label: labelOf(dietOptions(i18n), diet),
        remove: (current) => {
          return { ...current, diet: 'omnivore' }
        },
      }]

  return [
    ...dietFilters,
    ...restrictions.map((restriction): ActiveFilter => {
      return {
        isPreference: preferences.restrictions.includes(restriction),
        key: `restriction:${restriction}`,
        label: labelOf(restrictionOptions(i18n), restriction),
        tone: 'exclude',
        remove: (current) => {
          return { ...current, restrictions: without(current.restrictions, restriction) }
        },
      }
    }),
  ]
}

const dishTypeFiltersOf = (filters: RecipeFilters, { dishTypes = [] }: ActiveFilterContext) => {
  return filters.dishTypeCodes.map((code): ActiveFilter => {
    return {
      isPreference: false,
      key: `dishType:${code}`,
      label: dishTypes.find((dishType) => {
        return dishType.code === code
      })?.label ?? code,
      remove: (current) => {
        return { ...current, dishTypeCodes: without(current.dishTypeCodes, code) }
      },
    }
  })
}

const durationFiltersOf = ({ maxTotalMinutes }: RecipeFilters, { i18n }: ActiveFilterContext): ActiveFilter[] => {
  return maxTotalMinutes >= TOTAL_MINUTES.max
    ? []
    : [{
        isPreference: false,
        key: 'maxTotalMinutes',
        label: formatMaxMinutes(i18n, maxTotalMinutes),
        remove: (current) => {
          return { ...current, maxTotalMinutes: TOTAL_MINUTES.max }
        },
      }]
}

/** The filters the food preferences set, before any change. */
const filtersOf = ({ avoidedIngredients, climateZoneCode, diet, restrictions, seasonPreference }: SearchedPreferences): RecipeFilters => {
  return {
    avoidedIngredients,
    climateZoneCode,
    diet,
    dishTypeCodes: [],
    maxDifficulty: MAX_DIFFICULTY,
    maxTotalMinutes: TOTAL_MINUTES.max,
    minRating: undefined,
    requiredIngredients: [],
    restrictions,
    season: seasonOf(seasonPreference),
  }
}

/** @returns e.g. « ≤ 45 min » */
const formatMaxMinutes = (i18n: I18n, minutes: number) => {
  return i18n._(msg`≤ ${ph({ minutes })} min`)
}

/** @returns e.g. « 4 ★ et + », or « 5 ★ » for the best rating */
const formatMinRating = (i18n: I18n, rating: MinRating) => {
  return i18n._(rating === MIN_RATINGS.at(-1) ? msg`${ph({ rating })} ★` : msg`${ph({ rating })} ★ et +`)
}

/** @returns e.g. « Avec tomate » */
const formatRequiredIngredient = (i18n: I18n, name: string) => {
  const ingredient = name.charAt(0).toLocaleLowerCase(i18n.locale) + name.slice(1)

  return i18n._(msg`Avec ${ph({ ingredient })}`)
}

const idsOf = (ingredients: FilterIngredient[]) => {
  return sorted(ingredients.map(({ id }) => {
    return id
  }))
}

const ingredientFiltersOf = ({ avoidedIngredients, requiredIngredients }: RecipeFilters, { chosenIngredientIds = [], i18n, preferences }: ActiveFilterContext) => {
  return [
    ...requiredIngredients.map(({ id, name }): ActiveFilter => {
      return {
        isPreference: false,
        key: `required:${id}`,
        label: formatRequiredIngredient(i18n, name),
        tone: 'include',
        remove: (current) => {
          return { ...current, requiredIngredients: withoutIngredient(current.requiredIngredients, id) }
        },
      }
    }),
    ...avoidedIngredients
      .filter(({ id }) => {
        return !chosenIngredientIds.includes(id)
      })
      .map(({ id, name }): ActiveFilter => {
        return {
          isPreference: preferences.avoidedIngredients.some((ingredient) => {
            return ingredient.id === id
          }),
          key: `avoided:${id}`,
          label: formatAvoidedIngredient(i18n, name),
          tone: 'exclude',
          remove: (current) => {
            return { ...current, avoidedIngredients: withoutIngredient(current.avoidedIngredients, id) }
          },
        }
      }),
  ]
}

/** Whether both filters make the same search. */
const isSameSearch = (left: RecipeFilters, right: RecipeFilters) => {
  return JSON.stringify(toFilterQuery(left)) === JSON.stringify(toFilterQuery(right))
}

const levelFiltersOf = ({ maxDifficulty, minRating }: RecipeFilters, { i18n }: ActiveFilterContext) => {
  const difficultyFilters: ActiveFilter[] = maxDifficulty >= MAX_DIFFICULTY
    ? []
    : [{
        isPreference: false,
        key: 'maxDifficulty',
        label: i18n._(msg`Difficulté ≤ ${ph({ maxDifficulty })}`),
        remove: (current) => {
          return { ...current, maxDifficulty: MAX_DIFFICULTY }
        },
      }]
  const ratingFilters: ActiveFilter[] = minRating === undefined
    ? []
    : [{
        isPreference: false,
        key: 'minRating',
        label: formatMinRating(i18n, minRating),
        remove: (current) => {
          return { ...current, minRating: undefined }
        },
      }]

  return [...difficultyFilters, ...ratingFilters]
}

const seasonFiltersOf = ({ season }: RecipeFilters, { i18n, preferences }: ActiveFilterContext): ActiveFilter[] => {
  return season === undefined
    ? []
    : [{
        isPreference: season.period === 'now' && season.match === preferences.seasonPreference,
        key: 'season',
        label: formatSeason(i18n, season),
        remove: (current) => {
          return { ...current, season: undefined }
        },
      }]
}

const sorted = <Value extends string>(values: Value[]) => {
  // eslint-disable-next-line unicorn/no-array-sort -- Hermes has no `Array#toSorted`; the spread made the copy.
  return [...values].sort((left, right) => {
    return left.localeCompare(right)
  })
}

/**
 * The parameters of `filters`, lists sorted so that the same filters make the same query. An ingredient to avoid among
 * `chosenIngredientIds` is not avoided.
 */
const toFilterQuery = (filters: RecipeFilters, chosenIngredientIds: string[] = []): RecipeFilterQuery => {
  const allergens = sorted(filters.restrictions.map((restriction) => {
    return ALLERGENS[restriction]
  }))
  const [firstAllergen, ...otherAllergens] = allergens
  const avoidedIds = idsOf(filters.avoidedIngredients).filter((id) => {
    return !chosenIngredientIds.includes(id)
  })
  const requiredIds = idsOf(filters.requiredIngredients)

  return {
    ...(filters.diet !== 'omnivore' && { diet: DIET_KEYS[filters.diet] }),
    ...(filters.dishTypeCodes.length > 0 && { dishTypeCodes: sorted(filters.dishTypeCodes) }),
    ...(allergens.length > 0 && { excludedAllergens: [firstAllergen, ...otherAllergens] }),
    ...(avoidedIds.length > 0 && { excludedIngredientIds: avoidedIds }),
    ...(filters.maxDifficulty < MAX_DIFFICULTY && { maxDifficulty: filters.maxDifficulty }),
    ...(filters.maxTotalMinutes < TOTAL_MINUTES.max && { maxTotalDuration: `PT${filters.maxTotalMinutes}M` }),
    ...(filters.minRating !== undefined && { minRating: filters.minRating }),
    ...(requiredIds.length > 0 && { requiredIngredientIds: requiredIds }),
    ...(filters.season !== undefined && { climateZoneCode: filters.climateZoneCode, ...toSeasonQuery(filters.season) }),
  }
}

const without = <Value>(values: Value[], removed: Value) => {
  return values.filter((value) => {
    return value !== removed
  })
}

const withoutIngredient = (ingredients: FilterIngredient[], id: string) => {
  return ingredients.filter((ingredient) => {
    return ingredient.id !== id
  })
}

export {
  activeFiltersOf,
  filtersOf,
  formatMaxMinutes,
  formatMinRating,
  isSameSearch,
  MAX_DIFFICULTY,
  MIN_RATINGS,
  QUICK_MINUTES,
  toFilterQuery,
  TOTAL_MINUTES,
  withoutIngredient,
}
export type { ActiveFilter, DishTypeLabel, FilterIngredient, MinRating, RecipeFilterQuery, RecipeFilters }
