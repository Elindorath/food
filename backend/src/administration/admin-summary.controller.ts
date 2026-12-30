import { Controller, Get, HttpStatus, SerializeOptions, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'
import * as z from 'zod'

import { administratorProblemSchema } from './administration-problem.ts'
import { AdministratorGuard } from './administrator.guard.ts'
import { AdminSummaryRepository } from './admin-summary.repository.ts'
import { AdminUsersRepository } from './admin-users.repository.ts'

const countSchema = z.int().min(0)

const adminSummarySchema = z.object({
  accountCount: countSchema,
  guestCount: countSchema,
  ingredientCount: countSchema,
  recipeCount: countSchema,
  // Ingredients for which the presence of an allergen is unknown.
  unknownAllergenCount: countSchema,
  unknownDietCount: countSchema,
}).meta({ id: 'AdminSummary' })

@Controller('admin/summary')
@UseGuards(AdministratorGuard)
@ApiResponse({ standardSchema: administratorProblemSchema, status: HttpStatus.FORBIDDEN })
@ApiTags('admin')
class AdminSummaryController {

  public constructor(private readonly adminSummaryRepository: AdminSummaryRepository, private readonly adminUsersRepository: AdminUsersRepository) {
    // Dependencies are parameter properties.
  }

  @Get()
  @ApiOperation({ operationId: 'getAdminSummary', summary: 'Count what the administration manages' })
  @ApiResponse({ standardSchema: adminSummarySchema, status: HttpStatus.OK })
  @SerializeOptions({ schema: adminSummarySchema })
  public async get() {
    const [accountCount, guestCount, ingredientCounts, recipeCount] = await Promise.all([
      this.adminUsersRepository.count('ACCOUNT'),
      this.adminUsersRepository.count('GUEST'),
      this.adminSummaryRepository.countIngredients(),
      this.adminSummaryRepository.countRecipes(),
    ])

    return { accountCount, guestCount, ...ingredientCounts, recipeCount }
  }

}

export { AdminSummaryController }
