import { useAisleStorageLocations } from './use-aisle-kinds'
import { useIngredientOptions } from './use-ingredient-options'

import type { StockSuggestion } from '@/components/stock/stock'

/** The ingredients matching the typed text, with the location proposed from their aisle. */
export const useStockSuggestions = (query: string): StockSuggestion[] => {
  const ingredients = useIngredientOptions(query)
  const { data: locations } = useAisleStorageLocations()

  return ingredients.map(({ id, name, defaultAisleCode, defaultUnitCode }) => {
    return { id, name, location: locations?.get(defaultAisleCode), unitCode: defaultUnitCode }
  })
}
