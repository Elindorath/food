/** A recipe as listed in a collection screen. */
export type RecipeSummary = {
  id: string;
  title: string;
  cookingTime?: number;

  /** From 1 (très facile) to 5 (expert). */
  difficulty?: number;
  imageUrl?: string;
  preparationTime?: number;
  rating?: number;
}
