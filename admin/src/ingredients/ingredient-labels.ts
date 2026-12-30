import type { AllergenPresenceKey } from '@/api/gen/types/AllergenPresence'
import type { IngredientDietKey } from '@/api/gen/types/IngredientDiet'
import type { IngredientKindKey } from '@/api/gen/types/IngredientKind'
import type { IngredientReviewKey } from '@/api/gen/types/IngredientReview'

const UNKNOWN = 'Inconnu'

const DIET_LABELS: { readonly [Diet in IngredientDietKey]: string } = {
  OMNIVORE: 'Omnivore',
  PESCATARIAN: 'Pescétarien',
  VEGAN: 'Végan',
  VEGETARIAN: 'Végétarien',
}

const KIND_LABELS: { readonly [Kind in IngredientKindKey]: string } = {
  BRANDED: 'Produit de marque',
  INGREDIENT: 'Ingrédient',
  PREPARED: 'Plat préparé',
}

const PRESENCE_LABELS: { readonly [Presence in AllergenPresenceKey]: string } = {
  ABSENT: 'Absent',
  PRESENT: 'Présent',
  UNKNOWN,
}

const REVIEW_LABELS: { readonly [Review in IngredientReviewKey]: string } = {
  ALLERGENS: 'Allergène inconnu',
  DIET: 'Régime inconnu',
  NUTRITION: 'Valeur nutritionnelle manquante',
}

/** The key of `labels` that a select gave; undefined for any other text. */
const toKey = <Key extends string>(labels: { readonly [Name in Key]: string }, value: string) => {
  const isKey = (text: string): text is Key => {
    return Object.hasOwn(labels, text)
  }

  return isKey(value) ? value : undefined
}

/** The options of a select, by label. */
const toLabelOptions = (labels: { readonly [value: string]: string; }) => {
  return Object.entries(labels).map(([value, label]) => {
    return { label, value }
  })
}

export { DIET_LABELS, KIND_LABELS, PRESENCE_LABELS, REVIEW_LABELS, toKey, toLabelOptions, UNKNOWN }
