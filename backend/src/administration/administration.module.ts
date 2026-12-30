import { Module } from '@nestjs/common'

import { AuthModule } from '../auth/auth.module.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { DrizzleModule } from '../database/drizzle.module.ts'
import { RecipesModule } from '../recipes/recipes.module.ts'

import { AdminIngredientsController } from './admin-ingredients.controller.ts'
import { AdminIngredientsRepository } from './admin-ingredients.repository.ts'
import { AdminIngredientsService } from './admin-ingredients.service.ts'
import { AdminRecipesController } from './admin-recipes.controller.ts'
import { AdminRecipesRepository } from './admin-recipes.repository.ts'
import { AdminRecipesService } from './admin-recipes.service.ts'
import { AdminSummaryController } from './admin-summary.controller.ts'
import { AdminSummaryRepository } from './admin-summary.repository.ts'
import { AdminUsersController } from './admin-users.controller.ts'
import { AdminUsersRepository } from './admin-users.repository.ts'
import { AdminUsersService } from './admin-users.service.ts'

// The routes of the administration site (`admin/`), each behind `AdministratorGuard`.
@Module({
  imports: [AuthModule, DrizzleModule, RecipesModule],
  controllers: [AdminIngredientsController, AdminRecipesController, AdminSummaryController, AdminUsersController],
  providers: [
    AdminIngredientsRepository,
    AdminIngredientsService,
    AdminRecipesRepository,
    AdminRecipesService,
    AdminSummaryRepository,
    AdminUsersRepository,
    AdminUsersService,
    PageCursors,
  ],
})
export class AdministrationModule {}
