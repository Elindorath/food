/** An ingredient of the recipe found in the stock: what cooking takes of it and what is left, in the unit of the recipe. */
type UsedIngredient = {
  ingredientId: string;

  /** What is left of it in the stock once `taken` is gone; 0 when cooking empties it. */
  left: number;
  name: string;

  /** What the recipe asks for. */
  needed: number;
  taken: number;

  /** Shown after the quantities, e.g. « g »; empty for a unit without abbreviation. */
  unit: string;
  unitCode: string;
}

export type { UsedIngredient }
