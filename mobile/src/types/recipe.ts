import type { Ingredient } from './ingredient'
import type { Tag } from './tag'

type Recipe = {
  cookingTime: number;
  difficulty: number;
  id: string;
  preparationTime: number;
  servings: number;
  title: string;
  updatedAt: string;
  description?: string;
  ingredients?: RecipeIngredient[];
  rating?: number;
  steps?: Step[];
  tags?: Tag[];
}

type RecipeIngredient = {
  id: string;
  ingredientId: string;
  quantity: number;
  recipeId: string;
  unit: string;
  ingredient?: Ingredient;
}

type Step = {
  id: string;
  instruction: string;
  recipeId: string;
  stepOrder: number;
  duration?: number;
}

export type { Recipe, RecipeIngredient, Step }
