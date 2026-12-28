import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { dietOptions, labelOf, useSettings } from '@/account/settings'
import { filtersActions } from '@/components/search/filters-panel'
import { activeFiltersOf, filtersOf, formatMaxMinutes, isSameSearch, QUICK_MINUTES, toFilterQuery, withoutIngredient } from '@/components/search/recipe-filters'
import { seasonMatchOptions } from '@/components/search/season-filter'
import { useDishTypes } from '@/services/api/use-dish-types'
import { useIngredientOptions } from '@/services/api/use-ingredient-options'
import { useRecipeCount } from '@/services/api/use-recipe-search'

import type { I18n } from '@lingui/core'

import type { FiltersSheetState } from '@/components/search/filters-sheet'
import type { DishTypeLabel, FilterIngredient, RecipeFilters } from '@/components/search/recipe-filters'
import type { SearchFilter, SearchShortcut } from '@/components/search/search-filter-row'

type FiltersSheetOptions = {
  chosenIngredientIds: string[];

  dishTypes: DishTypeLabel[] | undefined;

  /** The filters the panel opens on. */
  filters: RecipeFilters;
  initial: RecipeFilters;
  onApply: (filters: RecipeFilters) => void;
  query: string;
}

/**
 * The filters of a search, starting from the food preferences: as chips whose « × » removes one, as shortcuts while
 * none is active, as the parameters of the search, and as the Filtres panel once `open`. An ingredient among
 * `chosenIngredientIds` is not avoided. `filterByDishType` keeps one dish type, as a tile of the home of Search does;
 * `filterByIngredient` adds an ingredient the recipes must have, no longer avoided.
 * `reset` goes back to the preferences, and to the home of Search.
 */
export const useRecipeFilters = ({ chosenIngredientIds = [], query = '' }: { chosenIngredientIds?: string[]; query?: string; } = {}) => {
  const { i18n } = useLingui()
  const { settings } = useSettings()
  const dishTypes = useDishTypes()
  const [changed, setChanged] = useState<RecipeFilters>()
  const [isApplied, setIsApplied] = useState(false)
  const initial = filtersOf(settings)
  const filters = changed === undefined ? initial : { ...changed, climateZoneCode: settings.climateZoneCode }
  const active = activeFiltersOf(filters, { chosenIngredientIds, dishTypes: dishTypes.data, i18n, preferences: settings })
  const sheet = useFiltersSheet({ chosenIngredientIds, dishTypes: dishTypes.data, filters, initial, query, onApply: (applied) => {
    setChanged(applied)
    setIsApplied(true)
  } })

  return {
    /** The active filters, as chips. */
    chips: active.map(({ key, label, remove, tone }): SearchFilter => {
      return {
        key,
        label,
        tone,
        onRemove: () => {
          setChanged(remove(filters))
        },
      }
    }),
    count: active.length,

    /** A preference is still applied: the count of results says so. */
    hasPreferences: active.some(({ isPreference }) => {
      return isPreference
    }),

    /** Filters applied from the panel, or one that is not a preference: they search even without text. */
    isFiltered: active.length > 0 && (isApplied || active.some(({ isPreference }) => {
      return !isPreference
    })),

    /** The filters are those of the preferences. */
    isInitial: isSameSearch(filters, initial),
    open: sheet.open,
    query: toFilterQuery(filters, chosenIngredientIds),
    sheet: sheet.sheet,
    shortcuts: active.length > 0 ? [] : shortcutsOf(i18n, filters, setChanged),
    filterByDishType: (code: string) => {
      setChanged({ ...filters, dishTypeCodes: [code] })
    },
    filterByIngredient: (ingredient: FilterIngredient) => {
      setChanged(requiring(filters, ingredient))
    },
    reset: () => {
      setChanged(undefined)
      setIsApplied(false)
      sheet.close()
    },
  }
}

// `filters` with `ingredient` required and no longer avoided.
const requiring = (filters: RecipeFilters, ingredient: FilterIngredient): RecipeFilters => {
  return {
    ...filters,
    avoidedIngredients: withoutIngredient(filters.avoidedIngredients, ingredient.id),
    requiredIngredients: [...withoutIngredient(filters.requiredIngredients, ingredient.id), ingredient],
  }
}

/** The shortcuts « Végétarien », « ≤ 30 min », « De saison » and « Rien hors saison », the last two for the current month, each setting its filter. */
const shortcutsOf = (i18n: I18n, filters: RecipeFilters, onChange: (changed: RecipeFilters) => void): SearchShortcut[] => {
  return [
    {
      label: labelOf(dietOptions(i18n), 'vegetarian'),
      onPress: () => {
        onChange({ ...filters, diet: 'vegetarian' })
      },
    },
    {
      label: formatMaxMinutes(i18n, QUICK_MINUTES),
      onPress: () => {
        onChange({ ...filters, maxTotalMinutes: QUICK_MINUTES })
      },
    },
    ...seasonMatchOptions(i18n).map(({ label, value }): SearchShortcut => {
      return {
        label,
        onPress: () => {
          onChange({ ...filters, season: { match: value, period: 'now' } })
        },
      }
    }),
  ]
}

/**
 * The Filtres panel: its changes stay a draft until « Afficher N recettes », which counts the recipes they would find;
 * « Réinitialiser » brings back `initial`.
 */
const useFiltersSheet = ({ chosenIngredientIds, dishTypes, filters, initial, onApply, query }: FiltersSheetOptions) => {
  const { i18n } = useLingui()
  const [draft, setDraft] = useState<RecipeFilters>()
  const [requiredQuery, setRequiredQuery] = useState('')
  const [avoidedQuery, setAvoidedQuery] = useState('')
  const requiredOptions = useIngredientOptions(requiredQuery)
  const avoidedOptions = useIngredientOptions(avoidedQuery)
  const count = useRecipeCount(query, { enabled: draft !== undefined, filters: toFilterQuery(draft ?? filters, chosenIngredientIds), ingredientIds: chosenIngredientIds })

  const sheet: FiltersSheetState | undefined = draft && {
    actions: filtersActions(i18n, {
      count,
      onApply: () => {
        onApply(draft)
        setDraft(undefined)
      },
      onReset: () => {
        setDraft(initial)
      },
    }),
    panel: {
      avoidedOptions,
      dishTypes,
      onAvoidedQueryChange: setAvoidedQuery,
      onChange: setDraft,
      onRequiredQueryChange: setRequiredQuery,
      requiredOptions,
      value: draft,
    },
    onDismiss: () => {
      setDraft(undefined)
    },
  }

  return {
    sheet,
    close: () => {
      setDraft(undefined)
    },
    open: () => {
      setDraft(filters)
    },
  }
}

