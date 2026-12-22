import type { NewIngredientValues } from '@/components/ingredient/new-ingredient'

import type { CreateIngredient } from './gen/types/CreateIngredient'

/** The ingredient of the sheet, once complete, under the identifier `id`. */
export function toCreateIngredient({ name, aisleCode, measures, unitCode = '' }: NewIngredientValues, id: string): CreateIngredient {
  return { id, name: name.trim(), defaultAisleCode: aisleCode, defaultUnitCode: unitCode, measures }
}
