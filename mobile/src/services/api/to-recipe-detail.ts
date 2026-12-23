import { formatUnit } from '@/components/recipe/recipe-form'
import { isoDurationToMinutes } from '@/utils/durations'

import { toImageUrl } from './to-image-url'

import type { UnitOption } from '@/components/recipe/recipe-form'
import type { RecipeDetailScreenProps } from '@/screens/recipe-detail-screen/recipe-detail-screen'

import type { DishType } from './gen/types/DishType'
import type { Recipe } from './gen/types/Recipe'

/** An ingredient line for the recipe's servings, with what scales it and finds its stock. */
type DetailIngredient = {
  ingredientId: string;
  name: string;
  quantity: number;

  /** Its abbreviation, or its name without one. */
  unit: string;
  unitCode: string;
}

type RecipeDetail = Pick<
  RecipeDetailScreenProps,
  'cookingTime' | 'description' | 'difficulty' | 'dishType' | 'imageUrl' | 'preparationTime' | 'steps' | 'title'
> & { ingredients: DetailIngredient[]; servings: number; }

type References = {
  dishTypes: DishType[];

  /** By ingredient id. */
  ingredientNames: Map<string, string>;
  units: UnitOption[];
}

/** The recipe of `GET /recipes/{id}`, as the detail screen shows it. */
export function toRecipeDetail(recipe: Recipe, { dishTypes, ingredientNames, units }: References): RecipeDetail {
  return {
    cookingTime: isoDurationToMinutes(recipe.cookDuration),
    description: recipe.description ?? undefined,
    difficulty: recipe.difficulty,
    // A retired dish type is no longer listed: the recipe shows none.
    dishType: dishTypes.find(({ code }) => {
      return code === recipe.dishTypeCode
    })?.label,
    imageUrl: toImageUrl(recipe.photoUrl),
    ingredients: recipe.ingredients.map(({ ingredientId, quantity, unitCode }) => {
      return {
        ingredientId,
        // An ingredient is never deleted: its name is always found.
        name: ingredientNames.get(ingredientId) ?? '',
        quantity,
        // A retired unit is no longer listed: its code stands in.
        unit: formatUnit(units.find(({ code }) => {
          return code === unitCode
        })) ?? unitCode,
        unitCode,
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

export type { DetailIngredient, RecipeDetail }
