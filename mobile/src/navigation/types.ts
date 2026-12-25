import type { NavigatorScreenParams } from '@react-navigation/native'

import type { Meal } from '@/components/planning/planning'

type HomeStackParameterList = {
  account: undefined;
  foodPreferences: undefined;
  homeRoot: undefined;
  language: undefined;
  reminders: undefined;
  theme: undefined;
  unitSystem: undefined;
}

type RecipesStackParameterList = {
  // `notice`: a message to show once, about what happened before coming back to the list.
  recipeList: { notice?: 'recipeDeleted'; } | undefined;

  /*
   * `chooseIngredients`: opens « Cuisiner avec ce que j'ai » on arrival; `ingredients`: searches with them on arrival.
   * From another tab, needs `initial: false`: without it, Search replaces the list as the root of the stack.
   */
  search: { chooseIngredients?: boolean; ingredients?: SearchIngredient[]; } | undefined;
}

type RootStackParameterList = {
  recipeDetail: { recipeId: string; };
  // A new recipe without `recipeId`.
  recipeForm: { recipeId: string; } | undefined;
  tabs: NavigatorScreenParams<TabParameterList>;
}

type SearchIngredient = {
  ingredientId: string;
  name: string;
}

type TabParameterList = {
  home: NavigatorScreenParams<HomeStackParameterList>;

  // `itemId`: opens the sheet of this item, once.
  inventory: { itemId?: string; } | undefined;

  /*
   * `weekOf`: a day of the shown week, the current one by default.
   * `mealToAdd`: opens the sheet that fills this meal of that day, once.
   */
  planning: { mealToAdd?: Meal; weekOf?: string; } | undefined;
  recipes: NavigatorScreenParams<RecipesStackParameterList>;
  shoppingList: undefined;
}

export type { HomeStackParameterList, RecipesStackParameterList, RootStackParameterList, SearchIngredient, TabParameterList }
