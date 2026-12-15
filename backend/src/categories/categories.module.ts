import { Module } from '@nestjs/common'

import { PageCursors } from '../common/api/page-cursors.ts'
import { DrizzleModule } from '../database/drizzle.module.ts'

import { CategoriesController } from './categories.controller.ts'
import { CategoriesRepository } from './categories.repository.ts'
import { CategoriesService } from './categories.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [CategoriesController],
  providers: [CategoriesRepository, CategoriesService, PageCursors],
})
export class CategoriesModule {}
