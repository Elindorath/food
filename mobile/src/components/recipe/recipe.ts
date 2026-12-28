/** A recipe as listed in a collection screen. */
export type RecipeSummary = {
  id: string;
  title: string;
  cookingTime?: number;

  /** From 1 (très facile) to 5 (expert). */
  difficulty?: number;
  dishTypeCode?: string;
  imageUrl?: string;

  /** In a search by ingredients: ingredients of the recipe neither chosen nor staples. */
  missingIngredientCount?: number;
  preparationTime?: number;
  rating?: number;
}
