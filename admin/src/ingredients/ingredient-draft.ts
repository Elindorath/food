import { parseNumberText, toNumberText } from '@/utils/number-text'

import { DIET_LABELS, KIND_LABELS, PRESENCE_LABELS, toKey } from './ingredient-labels'

import type { AdminIngredient } from '@/api/gen/types/AdminIngredient'
import type { AdminIngredientPatch } from '@/api/gen/types/AdminIngredientPatch'

const NUTRIENTS = ['kcal', 'protein', 'carbs', 'fat', 'fiber'] as const

/** What the fields of the form hold. An empty text is an unknown value. */
type IngredientDraft = { [Name in Nutrient]: string } & {
  defaultAisleCode: string;
  defaultUnitCode: string;
  diet: string;
  gluten: string;
  kind: string;
  lactose: string;
  name: string;
}

type Nutrient = typeof NUTRIENTS[number]

/** A quantity per 100 g: a number, not negative, or nothing. */
const isNutrientText = (text: string) => {
  const value = parseNumberText(text)

  return value === null || value >= 0
}

const toDraft = (ingredient: AdminIngredient): IngredientDraft => {
  return {
    name: ingredient.name,
    carbs: toNumberText(ingredient.carbs),
    defaultAisleCode: ingredient.defaultAisleCode,
    defaultUnitCode: ingredient.defaultUnitCode,
    diet: ingredient.diet ?? '',
    fat: toNumberText(ingredient.fat),
    fiber: toNumberText(ingredient.fiber),
    gluten: ingredient.allergens.GLUTEN,
    kcal: toNumberText(ingredient.kcal),
    kind: ingredient.kind ?? '',
    lactose: ingredient.allergens.LACTOSE,
    protein: toNumberText(ingredient.protein),
  }
}

/** The members the user changed: those of another administrator since the ingredient was read are not written over. */
const toPatch = (ingredient: AdminIngredient, draft: IngredientDraft): AdminIngredientPatch => {
  const initial = toDraft(ingredient)

  const isChanged = (member: keyof IngredientDraft) => {
    return draft[member] !== initial[member]
  }

  const allergens = {
    ...(isChanged('gluten') && { GLUTEN: toKey(PRESENCE_LABELS, draft.gluten) ?? 'UNKNOWN' }),
    ...(isChanged('lactose') && { LACTOSE: toKey(PRESENCE_LABELS, draft.lactose) ?? 'UNKNOWN' }),
  }

  return {
    ...(isChanged('name') && { name: draft.name.trim() }),
    ...(isChanged('defaultAisleCode') && { defaultAisleCode: draft.defaultAisleCode }),
    ...(isChanged('defaultUnitCode') && { defaultUnitCode: draft.defaultUnitCode }),
    ...(isChanged('diet') && { diet: toKey(DIET_LABELS, draft.diet) ?? null }),
    ...(isChanged('kind') && { kind: toKey(KIND_LABELS, draft.kind) ?? null }),
    ...(Object.keys(allergens).length > 0 && { allergens }),
    ...Object.fromEntries(NUTRIENTS.flatMap((nutrient) => {
      return isChanged(nutrient) ? [[nutrient, parseNumberText(draft[nutrient])]] : []
    })),
  }
}

export { isNutrientText, NUTRIENTS, toDraft, toPatch }
export type { IngredientDraft, Nutrient }
