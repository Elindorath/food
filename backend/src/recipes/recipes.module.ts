import { Module } from '@nestjs/common'

import { PageCursors } from '../common/api/page-cursors.ts'
import { DrizzleModule } from '../database/drizzle.module.ts'

import { MyRecipesController } from './my-recipes.controller.ts'
import { MyRecipesService } from './my-recipes.service.ts'
import { RecipesController } from './recipes.controller.ts'
import { RecipesRepository } from './recipes.repository.ts'
import { RecipesService } from './recipes.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [MyRecipesController, RecipesController],
  providers: [MyRecipesService, PageCursors, RecipesRepository, RecipesService],
})
export class RecipesModule {}
