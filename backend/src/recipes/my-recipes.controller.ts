import { Controller, Get, HttpStatus, Query, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { paginationSchema } from '../common/zod/pagination-schema.ts'
import { validationProblemSchema } from '../problems/problem.ts'

import { MyRecipesService } from './my-recipes.service.ts'
import { recipeSummaryPageSchema } from './recipe-summary-schema.ts'

import type * as z from 'zod'

@Controller('me')
@ApiTags('recipes')
class MyRecipesController {

  public constructor(private readonly myRecipesService: MyRecipesService) {
    // Dependencies are parameter properties.
  }

  @Get('recipes')
  @ApiOperation({ operationId: 'listMyRecipes', summary: 'List the recipes the user wrote or saved, newest first' })
  @ApiResponse({ standardSchema: recipeSummaryPageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: recipeSummaryPageSchema })
  public async list(
    @currentPrincipal() principal: SessionPrincipal,
    @Query({ schema: paginationSchema }) pagination: z.output<typeof paginationSchema>,
  ) {
    return this.myRecipesService.list(principal, pagination)
  }

}

export { MyRecipesController }
