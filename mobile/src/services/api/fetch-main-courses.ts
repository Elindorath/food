import { MAIN_DISH_TYPE_CODE } from '@/components/planning/planning'

import { fetchAllPages } from './fetch-all-pages'
import { searchRecipes } from './gen/clients/searchRecipes'

import type { Slot } from '@/components/planning/planning'
import type { RecipeFilterQuery } from '@/components/search/recipe-filters'

const PAGE_LIMIT = 100

/** The ids of the main courses within `filters` for each month of the slots: a season is that of the meal, not of today. */
export const fetchMainCourses = async (filters: RecipeFilterQuery, slots: Slot[]) => {
  const months = [...new Set(slots.map(({ date }) => {
    return date.month
  }))]

  const fetchIds = async (query: RecipeFilterQuery) => {
    const recipes = await fetchAllPages(async (cursor) => {
      return searchRecipes({ query: { ...query, cursor, dishTypeCodes: [MAIN_DISH_TYPE_CODE], limit: PAGE_LIMIT } }).unwrap()
    })

    return recipes.map(({ id }) => {
      return id
    })
  }

  if (filters.seasonMonths === undefined) {
    const recipeIds = await fetchIds(filters)

    return new Map(months.map((month) => {
      return [month, recipeIds]
    }))
  }

  return new Map(await Promise.all(months.map(async (month): Promise<[number, string[]]> => {
    return [month, await fetchIds({ ...filters, seasonMonths: [month] })]
  })))
}
