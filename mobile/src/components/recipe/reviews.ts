/** The average of every user's rating, and the rating and remark of the user. */
type RecipeReviews = {
  count: number;

  /** Absent while nobody has rated the recipe. */
  average?: number;
  remark?: string;

  /** From 1 to 5; absent while the user has not rated the recipe. */
  value?: number;
}

/** What the user writes: no value removes the rating and its remark. */
type ReviewChange = {
  remark?: string;
  value?: number;
}

export type { RecipeReviews, ReviewChange }
