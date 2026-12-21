import type { NavigatorScreenParams } from '@react-navigation/native'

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
  recipeList: undefined;
  search: undefined;
}

type RootStackParameterList = {
  recipeDetail: { recipeId: string; };
  recipeForm: undefined;
  tabs: NavigatorScreenParams<TabParameterList>;
}

type TabParameterList = {
  home: NavigatorScreenParams<HomeStackParameterList>;
  inventory: undefined;
  planning: undefined;
  recipes: NavigatorScreenParams<RecipesStackParameterList>;
  shoppingList: undefined;
}

export type { HomeStackParameterList, RecipesStackParameterList, RootStackParameterList, TabParameterList }
