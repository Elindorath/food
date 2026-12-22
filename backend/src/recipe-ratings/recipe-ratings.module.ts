import { Module } from '@nestjs/common'

import { DrizzleModule } from '../database/drizzle.module.ts'

import { RecipeRatingsController } from './recipe-ratings.controller.ts'
import { RecipeRatingsRepository } from './recipe-ratings.repository.ts'
import { RecipeRatingsService } from './recipe-ratings.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [RecipeRatingsController],
  providers: [RecipeRatingsRepository, RecipeRatingsService],
})
export class RecipeRatingsModule {}
