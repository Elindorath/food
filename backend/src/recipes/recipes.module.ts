import { Module } from '@nestjs/common'

import { PageCursors } from '../common/api/page-cursors.ts'
import { DrizzleModule } from '../database/drizzle.module.ts'

import { MyRecipesController } from './my-recipes.controller.ts'
import { MyRecipesService } from './my-recipes.service.ts'
import { RecipesController } from './recipes.controller.ts'
import { RecipesRepository } from './recipes.repository.ts'
import { RecipesService } from './recipes.service.ts'
import { RecipeSearchController } from './recipe-search.controller.ts'
import { RecipeSearchRepository } from './recipe-search.repository.ts'
import { RecipeSearchService } from './recipe-search.service.ts'

@Module({
  imports: [DrizzleModule],
  exports: [RecipesService],
  controllers: [MyRecipesController, RecipesController, RecipeSearchController],
  providers: [MyRecipesService, PageCursors, RecipeSearchRepository, RecipeSearchService, RecipesRepository, RecipesService],
})
export class RecipesModule {}
