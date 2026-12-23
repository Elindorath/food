import { Module } from '@nestjs/common'

import { DrizzleModule } from '../database/drizzle.module.ts'

import { RecipeIdeasController } from './recipe-ideas.controller.ts'
import { RecipeIdeasRepository } from './recipe-ideas.repository.ts'
import { RecipeIdeasService } from './recipe-ideas.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [RecipeIdeasController],
  providers: [RecipeIdeasRepository, RecipeIdeasService],
})
export class RecipeIdeasModule {}
