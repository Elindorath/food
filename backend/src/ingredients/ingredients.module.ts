import { Module } from '@nestjs/common'

import { PageCursors } from '../common/api/page-cursors.ts'
import { DrizzleModule } from '../database/drizzle.module.ts'

import { IngredientsController } from './ingredients.controller.ts'
import { IngredientsRepository } from './ingredients.repository.ts'
import { IngredientsService } from './ingredients.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [IngredientsController],
  providers: [IngredientsRepository, IngredientsService, PageCursors],
})
export class IngredientsModule {}
