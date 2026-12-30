import * as z from 'zod'

import { ingredientKindEnum } from '../database/schema/ingredient-table.ts'
import { unitDimensionEnum } from '../database/schema/unit-table.ts'

import { comparableName } from './comparable-name.ts'

// The format of the files `nutrition-data` writes, raised when a reader has to change.
const FORMAT = 2
// From 0, vegan, to 3, omnivore.
const MAX_DIET_RANK = 3
// Per 100 g. Pure fat holds 900 kcal; a source may round slightly above it.
const MAX_KCAL = 950
// A source may round slightly above 100 g too.
const MAX_GRAMS = 110

const gramsSchema = z.number().min(0)
  .max(MAX_GRAMS)
  .nullable()

const importedIngredientSchema = z.strictObject({
  name: z.string().trim()
    .min(1),
  sourceFoodId: z.string().regex(/^[a-z-]+:.+$/u),
  aisle: z.string().min(1),
  // By code: whether the ingredient contains the allergen, null when unknown.
  allergens: z.record(z.string(), z.boolean().nullable()),
  carbs: gramsSchema,
  dietRank: z.int().min(0)
    .max(MAX_DIET_RANK)
    .nullable(),
  fat: gramsSchema,
  fiber: gramsSchema,
  kcal: z.number().min(0)
    .max(MAX_KCAL)
    .nullable(),
  kind: z.string().toUpperCase()
    .pipe(z.enum(ingredientKindEnum.enumValues)),
  measures: z.array(z.enum(unitDimensionEnum.enumValues)).nonempty(),
  // The food that gives the name, or `translation`: only the file keeps it.
  nameFrom: z.string(),
  protein: gramsSchema,
  unit: z.string().min(1),
})

const isUnique = (values: string[]) => {
  const distinct = new Set(values)

  return distinct.size === values.length
}

const ingredientFileSchema = z.strictObject({
  format: z.literal(FORMAT),
  ingredients: z.array(importedIngredientSchema)
    .refine((ingredients) => {
      return isUnique(ingredients.map(({ sourceFoodId }) => {
        return sourceFoodId
      }))
    }, 'Each `sourceFoodId` once')
    .refine((ingredients) => {
      return isUnique(ingredients.map(({ name }) => {
        return comparableName(name)
      }))
    }, 'Each `name` once, case and accents ignored'),
  // The attribution each source requires.
  sources: z.record(z.string(), z.strictObject({
    attribution: z.string().min(1),
    license: z.string().min(1),
    title: z.string().min(1),
    version: z.string().min(1),
  })),
}).refine(({ ingredients, sources }) => {
  return ingredients.every(({ sourceFoodId }) => {
    return Object.hasOwn(sources, sourceFoodId.slice(0, sourceFoodId.indexOf(':')))
  })
}, 'Every source has its attribution')

type ImportedIngredient = z.output<typeof importedIngredientSchema>

export { ingredientFileSchema }
export type { ImportedIngredient }
