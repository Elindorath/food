import { formatUnit } from '@/components/recipe/recipe-form'
import { isoDurationToMinutes } from '@/utils/durations'

import type { UnitOption } from '@/components/recipe/recipe-form'
import type { RecipeDetailScreenProps } from '@/screens/recipe-detail-screen/recipe-detail-screen'

import type { Category } from './gen/types/Category'
import type { Recipe } from './gen/types/Recipe'

export type RecipeDetail = Pick<
  RecipeDetailScreenProps,
  'categories' | 'cookingTime' | 'description' | 'difficulty' | 'imageUrl' | 'ingredients' | 'preparationTime' | 'servings' | 'steps' | 'title'
>

type References = {
  categories: Category[];

  /** By ingredient id. */
  ingredientNames: Map<string, string>;
  units: UnitOption[];
}

/** The recipe of `GET /recipes/{id}`, as the detail screen shows it. */
export function toRecipeDetail(recipe: Recipe, { categories, ingredientNames, units }: References): RecipeDetail {
  return {
    // In the order of the list, by label; a retired category is no longer listed.
    categories: categories.filter(({ id }) => {
      return recipe.categoryIds.includes(id)
    }).map(({ label }) => {
      return label
    }),
    cookingTime: isoDurationToMinutes(recipe.cookDuration),
    description: recipe.description ?? undefined,
    difficulty: recipe.difficulty,
    imageUrl: recipe.photoUrl ?? undefined,
    ingredients: recipe.ingredients.map(({ ingredientId, quantity, unitCode }) => {
      return {
      // An ingredient is never deleted: its name is always found.
        name: ingredientNames.get(ingredientId) ?? '',
        quantity,
        // A retired unit is no longer listed: its code stands in.
        unit: formatUnit(units.find(({ code }) => {
          return code === unitCode
        })) ?? unitCode,
      }
    }),
    preparationTime: isoDurationToMinutes(recipe.prepDuration),
    servings: recipe.servings,
    steps: recipe.steps.map(({ duration, instruction }) => {
      return {
        duration: duration === null ? undefined : isoDurationToMinutes(duration),
        instruction,
      }
    }),
    title: recipe.title,
  }
}
