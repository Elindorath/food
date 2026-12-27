import { aisleKindTable } from './schema/aisle-kind-table.ts'
import { aisleTable } from './schema/aisle-table.ts'
import { allergenTable } from './schema/allergen-table.ts'
import { climateZoneTable } from './schema/climate-zone-table.ts'
import { cookingMethodTable } from './schema/cooking-method-table.ts'
import { cookingSessionTable } from './schema/cooking-session-table.ts'
import { dishTypeTable } from './schema/dish-type-table.ts'
import { emailCodeTable } from './schema/email-code-table.ts'
import { ingredientAllergenTable } from './schema/ingredient-allergen-table.ts'
import { ingredientSeasonTable } from './schema/ingredient-season-table.ts'
import { ingredientTable } from './schema/ingredient-table.ts'
import { ingredientUnitTable } from './schema/ingredient-unit-table.ts'
import { mealPlanEntryTable } from './schema/meal-plan-entry-table.ts'
import { passkeyChallengeTable } from './schema/passkey-challenge-table.ts'
import { passkeyTable } from './schema/passkey-table.ts'
import { photoTable } from './schema/photo-table.ts'
import { recipeCookingMethodTable } from './schema/recipe-cooking-method-table.ts'
import { recipeIngredientTable } from './schema/recipe-ingredient-table.ts'
import { recipeRatingTable } from './schema/recipe-rating-table.ts'
import { recipeStepTable } from './schema/recipe-step-table.ts'
import { recipeTable } from './schema/recipe-table.ts'
import { aisleRelations } from './schema/relations/aisle-relations.ts'
import { allergenRelations } from './schema/relations/allergen-relations.ts'
import { climateZoneRelations } from './schema/relations/climate-zone-relations.ts'
import { cookingSessionRelations } from './schema/relations/cooking-session-relations.ts'
import { ingredientAllergenRelations } from './schema/relations/ingredient-allergen-relations.ts'
import { ingredientRelations } from './schema/relations/ingredient-relations.ts'
import { ingredientSeasonRelations } from './schema/relations/ingredient-season-relations.ts'
import { ingredientUnitRelations } from './schema/relations/ingredient-unit-relations.ts'
import { mealPlanEntryRelations } from './schema/relations/meal-plan-entry-relations.ts'
import { passkeyRelations } from './schema/relations/passkey-relations.ts'
import { photoRelations } from './schema/relations/photo-relations.ts'
import { recipeCookingMethodRelations } from './schema/relations/recipe-cooking-method-relations.ts'
import { recipeIngredientRelations } from './schema/relations/recipe-ingredient-relations.ts'
import { recipeRatingRelations } from './schema/relations/recipe-rating-relations.ts'
import { recipeRelations } from './schema/relations/recipe-relations.ts'
import { recipeStepRelations } from './schema/relations/recipe-step-relations.ts'
import { savedRecipeRelations } from './schema/relations/saved-recipe-relations.ts'
import { shoppingItemRelations } from './schema/relations/shopping-item-relations.ts'
import { shoppingItemSourceRelations } from './schema/relations/shopping-item-source-relations.ts'
import { shoppingRecipeNeedRelations } from './schema/relations/shopping-recipe-need-relations.ts'
import { stockAdjustmentRelations } from './schema/relations/stock-adjustment-relations.ts'
import { stockConsumptionRelations } from './schema/relations/stock-consumption-relations.ts'
import { stockItemRelations } from './schema/relations/stock-item-relations.ts'
import { storageLocationRelations } from './schema/relations/storage-location-relations.ts'
import { userAllergenRelations } from './schema/relations/user-allergen-relations.ts'
import { userIdentityRelations } from './schema/relations/user-identity-relations.ts'
import { userIngredientPreferenceRelations } from './schema/relations/user-ingredient-preference-relations.ts'
import { userRecentSearchRelations } from './schema/relations/user-recent-search-relations.ts'
import { userRelations } from './schema/relations/user-relations.ts'
import { userSessionRelations } from './schema/relations/user-session-relations.ts'
import { userSettingsRelations } from './schema/relations/user-settings-relations.ts'
import { savedRecipeTable } from './schema/saved-recipe-table.ts'
import { shoppingItemSourceTable } from './schema/shopping-item-source-table.ts'
import { shoppingItemTable } from './schema/shopping-item-table.ts'
import { shoppingRecipeNeedTable } from './schema/shopping-recipe-need-table.ts'
import { stockAdjustmentTable } from './schema/stock-adjustment-table.ts'
import { stockConsumptionTable } from './schema/stock-consumption-table.ts'
import { stockItemTable } from './schema/stock-item-table.ts'
import { storageLocationKindTable } from './schema/storage-location-kind-table.ts'
import { storageLocationTable } from './schema/storage-location-table.ts'
import { unitTable } from './schema/unit-table.ts'
import { userAllergenTable } from './schema/user-allergen-table.ts'
import { userIdentityTable } from './schema/user-identity-table.ts'
import { userIngredientPreferenceTable } from './schema/user-ingredient-preference-table.ts'
import { userRecentSearchTable } from './schema/user-recent-search-table.ts'
import { userSessionTable } from './schema/user-session-table.ts'
import { userSettingsTable } from './schema/user-settings-table.ts'
import { userTable } from './schema/user-table.ts'

/* eslint-disable canonical/no-re-export -- Drizzle reads the tables and relations from a single schema object. */
export const schemaTables = {
  aisleKindTable,
  aisleRelations,
  aisleTable,
  allergenRelations,
  allergenTable,
  climateZoneRelations,
  climateZoneTable,
  cookingMethodTable,
  cookingSessionRelations,
  cookingSessionTable,
  dishTypeTable,
  emailCodeTable,
  ingredientAllergenRelations,
  ingredientAllergenTable,
  ingredientRelations,
  ingredientSeasonRelations,
  ingredientSeasonTable,
  ingredientTable,
  ingredientUnitRelations,
  ingredientUnitTable,
  mealPlanEntryRelations,
  mealPlanEntryTable,
  passkeyChallengeTable,
  passkeyRelations,
  passkeyTable,
  photoRelations,
  photoTable,
  recipeCookingMethodRelations,
  recipeCookingMethodTable,
  recipeIngredientRelations,
  recipeIngredientTable,
  recipeRatingRelations,
  recipeRatingTable,
  recipeRelations,
  recipeStepRelations,
  recipeStepTable,
  recipeTable,
  savedRecipeRelations,
  savedRecipeTable,
  shoppingItemRelations,
  shoppingItemSourceRelations,
  shoppingItemSourceTable,
  shoppingItemTable,
  shoppingRecipeNeedRelations,
  shoppingRecipeNeedTable,
  stockAdjustmentRelations,
  stockAdjustmentTable,
  stockConsumptionRelations,
  stockConsumptionTable,
  stockItemRelations,
  stockItemTable,
  storageLocationKindTable,
  storageLocationRelations,
  storageLocationTable,
  unitTable,
  userAllergenRelations,
  userAllergenTable,
  userIdentityRelations,
  userIdentityTable,
  userIngredientPreferenceRelations,
  userIngredientPreferenceTable,
  userRecentSearchRelations,
  userRecentSearchTable,
  userRelations,
  userSessionRelations,
  userSessionTable,
  userSettingsRelations,
  userSettingsTable,
  userTable,
}
/* eslint-enable canonical/no-re-export */
