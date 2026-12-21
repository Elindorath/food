import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { LoggerModule } from 'nestjs-pino'

import { CategoriesModule } from './categories/categories.module.ts'
import { getConfig } from './config/config.ts'
import { getLogConfig } from './config/log-config.ts'
import { DrizzleModule } from './database/drizzle.module.ts'
import { GLOBAL_PROVIDERS } from './global-providers.ts'
import { IngredientsModule } from './ingredients/ingredients.module.ts'
import { getLoggerParameters } from './logger/logger-parameters.ts'
import { RecipesModule } from './recipes/recipes.module.ts'
import { UnitsModule } from './units/units.module.ts'
import { UsersModule } from './users/users.module.ts'

const loggerParameters = getLoggerParameters(getLogConfig())

@Module({
  imports: [
    CategoriesModule,
    ConfigModule.forRoot({
      ignoreEnvFile: true,
      isGlobal: true,
      load: [getConfig],
      // `ConfigService` serves the validated configuration only, never a raw variable.
      // eslint-disable-next-line unicorn/name-replacements -- Option name of `@nestjs/config`.
      skipProcessEnv: true,
    }),
    DrizzleModule,
    IngredientsModule,
    LoggerModule.forRoot(loggerParameters),
    RecipesModule,
    UnitsModule,
    UsersModule,
  ],
  controllers: [],
  providers: GLOBAL_PROVIDERS,
})
export class AppModule {}
