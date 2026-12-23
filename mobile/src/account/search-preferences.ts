import { msg, ph } from '@lingui/core/macro'

import { dietOptions, labelOf, restrictionOptions } from './settings'

import type { I18n } from '@lingui/core'

import type { AllergenCodeKey } from '@/services/api/gen/types/AllergenCode'
import type { DietKey } from '@/services/api/gen/types/Diet'

import type { AvoidedIngredient, Diet, Restriction, Settings } from './settings'

type SearchedPreferences = Pick<Settings, 'avoidedIngredients' | 'diet' | 'restrictions'>

/** One preference a search applies; `key` tells it apart from the others. */
type SearchPreference =
  | { diet: Exclude<Diet, 'omnivore'>; key: string; kind: 'diet'; }
  | { ingredient: AvoidedIngredient; key: string; kind: 'ingredient'; }
  | { key: string; kind: 'restriction'; restriction: Restriction; }

/** The parameters of `GET /recipes` that apply the preferences. */
type SearchPreferenceQuery = {
  diet?: DietKey;
  excludedAllergens?: [AllergenCodeKey, ...AllergenCodeKey[]];
  excludedIngredientIds?: string[];
}

/** Most ingredients to avoid, as many as a search sends. */
const MAX_AVOIDED_INGREDIENTS = 20

const DIET_KEYS: { [D in Exclude<Diet, 'omnivore'>]: DietKey } = { pescatarian: 'PESCATARIAN', vegan: 'VEGAN', vegetarian: 'VEGETARIAN' }

const ALLERGENS: { [R in Restriction]: AllergenCodeKey } = { glutenFree: 'GLUTEN', lactoseFree: 'LACTOSE' }

/** @returns e.g. « Sans beurre » */
const formatAvoidedIngredient = (i18n: I18n, name: string) => {
  const ingredient = name.charAt(0).toLocaleLowerCase(i18n.locale) + name.slice(1)

  return i18n._(msg`Sans ${ph({ ingredient })}`)
}

/** @returns e.g. « Végétarien », « Sans gluten », « Sans beurre » */
const formatSearchPreference = (i18n: I18n, preference: SearchPreference) => {
  switch (preference.kind) {
    case 'diet': {
      return labelOf(dietOptions(i18n), preference.diet)
    }
    case 'ingredient': {
      return formatAvoidedIngredient(i18n, preference.ingredient.name)
    }
    case 'restriction': {
      return labelOf(restrictionOptions(i18n), preference.restriction)
    }
  }
}

const ofKind = <Kind extends SearchPreference['kind']>(kind: Kind) => {
  return (preference: SearchPreference): preference is Extract<SearchPreference, { kind: Kind; }> => {
    return preference.kind === kind
  }
}

/** The preferences a search applies: an ingredient chosen for the search is not avoided in it. */
const searchPreferencesOf = ({ avoidedIngredients, diet, restrictions }: SearchedPreferences, chosenIngredientIds: string[] = []): SearchPreference[] => {
  const chosen = new Set(chosenIngredientIds)

  return [
    ...(diet === 'omnivore' ? [] : [{ diet, key: 'diet', kind: 'diet' as const }]),
    ...restrictions.map((restriction) => {
      return { key: `restriction:${restriction}`, kind: 'restriction' as const, restriction }
    }),
    ...avoidedIngredients
      .filter(({ id }) => {
        return !chosen.has(id)
      })
      .map((ingredient) => {
        return { ingredient, key: `ingredient:${ingredient.id}`, kind: 'ingredient' as const }
      }),
  ]
}

const sorted = <Value extends string>(values: Value[]) => {
  // eslint-disable-next-line unicorn/no-array-sort -- Hermes has no `Array#toSorted`; the spread made the copy.
  return [...values].sort((left, right) => {
    return left.localeCompare(right)
  })
}

/** The parameters of `preferences`, lists sorted so that the same preferences make the same query. */
const toSearchQuery = (preferences: SearchPreference[]): SearchPreferenceQuery => {
  const allergens = sorted(preferences.filter(ofKind('restriction')).map(({ restriction }) => {
    return ALLERGENS[restriction]
  }))
  const [firstAllergen, ...otherAllergens] = allergens
  const ingredientIds = preferences.filter(ofKind('ingredient')).map(({ ingredient }) => {
    return ingredient.id
  })
  const diet = preferences.find((preference) => {
    return preference.kind === 'diet'
  })

  return {
    ...(diet && { diet: DIET_KEYS[diet.diet] }),
    ...(allergens.length > 0 && { excludedAllergens: [firstAllergen, ...otherAllergens] }),
    ...(ingredientIds.length > 0 && { excludedIngredientIds: sorted(ingredientIds) }),
  }
}

export { formatAvoidedIngredient, formatSearchPreference, MAX_AVOIDED_INGREDIENTS, searchPreferencesOf, toSearchQuery }
export type { SearchedPreferences, SearchPreference, SearchPreferenceQuery }
