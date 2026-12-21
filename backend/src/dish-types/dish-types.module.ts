import { Module } from '@nestjs/common'

import { PageCursors } from '../common/api/page-cursors.ts'
import { DrizzleModule } from '../database/drizzle.module.ts'

import { DishTypesController } from './dish-types.controller.ts'
import { DishTypesRepository } from './dish-types.repository.ts'
import { DishTypesService } from './dish-types.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [DishTypesController],
  providers: [DishTypesRepository, DishTypesService, PageCursors],
})
export class DishTypesModule {}
