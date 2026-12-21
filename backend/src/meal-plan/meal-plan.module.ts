import { Module } from '@nestjs/common'

import { PageCursors } from '../common/api/page-cursors.ts'
import { DrizzleModule } from '../database/drizzle.module.ts'

import { MealPlanController } from './meal-plan.controller.ts'
import { MealPlanRepository } from './meal-plan.repository.ts'
import { MealPlanService } from './meal-plan.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [MealPlanController],
  providers: [MealPlanRepository, MealPlanService, PageCursors],
})
export class MealPlanModule {}
