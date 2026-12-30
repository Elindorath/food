import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { LoggerModule } from 'nestjs-pino'

import { AdministrationModule } from './administration/administration.module.ts'
import { AisleKindsModule } from './aisle-kinds/aisle-kinds.module.ts'
import { AuthModule } from './auth/auth.module.ts'
import { ClimateZonesModule } from './climate-zones/climate-zones.module.ts'
import { getConfig } from './config/config.ts'
import { getLogConfig } from './config/log-config.ts'
import { CookingSessionsModule } from './cooking-sessions/cooking-sessions.module.ts'
import { DrizzleModule } from './database/drizzle.module.ts'
import { DishTypesModule } from './dish-types/dish-types.module.ts'
import { GLOBAL_PROVIDERS } from './global-providers.ts'
import { IngredientsModule } from './ingredients/ingredients.module.ts'
import { getLoggerParameters } from './logger/logger-parameters.ts'
import { MealPlanModule } from './meal-plan/meal-plan.module.ts'
import { PhotosModule } from './photos/photos.module.ts'
import { RecentSearchesModule } from './recent-searches/recent-searches.module.ts'
import { RecipesModule } from './recipes/recipes.module.ts'
import { RecipeIdeasModule } from './recipe-ideas/recipe-ideas.module.ts'
import { RecipeRatingsModule } from './recipe-ratings/recipe-ratings.module.ts'
import { SearchPreferencesModule } from './search-preferences/search-preferences.module.ts'
import { SearchSuggestionsModule } from './search-suggestions/search-suggestions.module.ts'
import { ShoppingListModule } from './shopping-list/shopping-list.module.ts'
import { StockModule } from './stock/stock.module.ts'
import { StockConsumptionModule } from './stock-consumption/stock-consumption.module.ts'
import { StorageLocationKindsModule } from './storage-location-kinds/storage-location-kinds.module.ts'
import { UnitsModule } from './units/units.module.ts'
import { UsersModule } from './users/users.module.ts'

const loggerParameters = getLoggerParameters(getLogConfig())

@Module({
  imports: [
    AdministrationModule,
    AisleKindsModule,
    AuthModule,
    ClimateZonesModule,
    ConfigModule.forRoot({
      ignoreEnvFile: true,
      isGlobal: true,
      load: [getConfig],
      // `ConfigService` serves the validated configuration only, never a raw variable.
      // eslint-disable-next-line unicorn/name-replacements -- Option name of `@nestjs/config`.
      skipProcessEnv: true,
    }),
    CookingSessionsModule,
    DishTypesModule,
    DrizzleModule,
    IngredientsModule,
    LoggerModule.forRoot(loggerParameters),
    MealPlanModule,
    PhotosModule,
    RecentSearchesModule,
    RecipeIdeasModule,
    RecipeRatingsModule,
    RecipesModule,
    SearchPreferencesModule,
    SearchSuggestionsModule,
    ShoppingListModule,
    StockConsumptionModule,
    StockModule,
    StorageLocationKindsModule,
    UnitsModule,
    UsersModule,
  ],
  controllers: [],
  providers: GLOBAL_PROVIDERS,
})
export class AppModule {}
