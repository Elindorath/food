import { i18n } from '@lingui/core'
import { describe, expect, it } from 'vitest'

import { DEFAULT_SETTINGS } from '@/account/settings'

import { activeFiltersOf, filtersOf, isSameSearch, toFilterQuery } from './recipe-filters'

import type { RecipeFilters } from './recipe-filters'

const BUTTER = { id: '019b0f7e-0000-7000-8000-0000000000c2', name: 'Beurre' }
const MILK = { id: '019b0f7e-0000-7000-8000-0000000000c1', name: 'Lait' }
const TOMATO = { id: '019b0f7e-0000-7000-8000-0000000000c3', name: 'Tomate' }

const preferences = { avoidedIngredients: [BUTTER], climateZoneCode: 'FR', diet: 'vegetarian' as const, restrictions: ['lactoseFree' as const], seasonPreference: 'any' as const }
const dishTypes = [{ code: 'MAIN', label: 'Plat' }, { code: 'DESSERT', label: 'Dessert' }]

const every: RecipeFilters = {
  avoidedIngredients: [BUTTER, MILK],
  climateZoneCode: 'FR',
  diet: 'vegetarian',
  dishTypeCodes: ['MAIN', 'DESSERT'],
  maxDifficulty: 3,
  maxTotalMinutes: 45,
  minRating: 4,
  requiredIngredients: [TOMATO],
  restrictions: ['lactoseFree', 'glutenFree'],
  season: { match: 'inSeason', period: 'winter' },
}

describe('recipe-filters', () => {
  describe(filtersOf, () => {
    it('should start from the diet, the restrictions and the ingredients to avoid, every other filter off', () => {
      expect(toFilterQuery(filtersOf(preferences))).toStrictEqual({ diet: 'VEGETARIAN', excludedAllergens: ['LACTOSE'], excludedIngredientIds: [BUTTER.id] })
    })

    it('should start from the season preference, for the current month and in the climate zone', () => {
      expect(toFilterQuery(filtersOf({ ...DEFAULT_SETTINGS, climateZoneCode: 'RE', seasonPreference: 'notOutOfSeason' }))).toStrictEqual({
        climateZoneCode: 'RE',
        seasonMatch: 'NOT_OUT_OF_SEASON',
        seasonMonths: [Temporal.Now.plainDateISO().month],
      })
    })
  })

  describe(toFilterQuery, () => {
    it('should send every filter, lists sorted', () => {
      expect(toFilterQuery(every)).toStrictEqual({
        climateZoneCode: 'FR',
        diet: 'VEGETARIAN',
        dishTypeCodes: ['DESSERT', 'MAIN'],
        excludedAllergens: ['GLUTEN', 'LACTOSE'],
        excludedIngredientIds: [MILK.id, BUTTER.id],
        maxDifficulty: 3,
        maxTotalDuration: 'PT45M',
        minRating: 4,
        requiredIngredientIds: [TOMATO.id],
        seasonMatch: 'IN_SEASON',
        seasonMonths: [1, 2, 12],
      })
    })

    it('should send the current month of the device, the recipes without a season kept', () => {
      expect(toFilterQuery({ ...every, season: { match: 'notOutOfSeason', period: 'now' } })).toMatchObject({
        seasonMatch: 'NOT_OUT_OF_SEASON',
        seasonMonths: [Temporal.Now.plainDateISO().month],
      })
    })

    it('should send nothing for an omnivore without filters, and not avoid a chosen ingredient', () => {
      expect(toFilterQuery({ ...filtersOf({ avoidedIngredients: [BUTTER], climateZoneCode: 'FR', diet: 'omnivore', restrictions: [], seasonPreference: 'any' }) }, [BUTTER.id])).toStrictEqual({})
    })
  })

  describe(activeFiltersOf, () => {
    it('should list the filters in the order of the panel, the preferences told apart', () => {
      expect(activeFiltersOf(every, { dishTypes, i18n, preferences }).map(({ isPreference, label, tone }) => {
        return { isPreference, label, tone }
      })).toStrictEqual([
        { isPreference: false, label: 'Plat', tone: undefined },
        { isPreference: false, label: 'Dessert', tone: undefined },
        { isPreference: true, label: 'Végétarien', tone: undefined },
        { isPreference: true, label: 'Sans lactose', tone: 'exclude' },
        { isPreference: false, label: 'Sans gluten', tone: 'exclude' },
        { isPreference: false, label: 'De saison · hiver', tone: undefined },
        { isPreference: false, label: '≤ 45 min', tone: undefined },
        { isPreference: false, label: 'Avec tomate', tone: 'include' },
        { isPreference: true, label: 'Sans beurre', tone: 'exclude' },
        { isPreference: false, label: 'Sans lait', tone: 'exclude' },
        { isPreference: false, label: 'Difficulté ≤ 3', tone: undefined },
        { isPreference: false, label: '4 ★ et +', tone: undefined },
      ])
    })

    it('should not name the period of the current month', () => {
      const filters: RecipeFilters = { ...filtersOf({ avoidedIngredients: [], climateZoneCode: 'FR', diet: 'omnivore', restrictions: [], seasonPreference: 'any' }), season: { match: 'notOutOfSeason', period: 'now' } }

      expect(activeFiltersOf(filters, { i18n, preferences }).map(({ label }) => {
        return label
      })).toStrictEqual(['Rien hors saison'])
    })

    it('should remove each filter alone', () => {
      const removed = activeFiltersOf(every, { dishTypes, i18n, preferences }).reduce((filters, { remove }) => {
        return remove(filters)
      }, every)

      expect(activeFiltersOf(removed, { i18n, preferences })).toStrictEqual([])
    })

    it('should not show an ingredient to avoid chosen for the search', () => {
      expect(activeFiltersOf(filtersOf(preferences), { chosenIngredientIds: [BUTTER.id], i18n, preferences }).map(({ label }) => {
        return label
      })).toStrictEqual(['Végétarien', 'Sans lactose'])
    })
  })

  describe(isSameSearch, () => {
    it('should compare the searches the filters make, whatever their order', () => {
      expect(isSameSearch(every, { ...every, dishTypeCodes: ['DESSERT', 'MAIN'] })).toBe(true)
      expect(isSameSearch(every, { ...every, minRating: 5 })).toBe(false)
    })
  })
})
