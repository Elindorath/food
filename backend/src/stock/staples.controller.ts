import { Body, Controller, Get, HttpCode, HttpStatus, Param, Put, Query, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { paginationSchema } from '../common/zod/pagination-schema.ts'
import { validationProblemSchema } from '../problems/problem.ts'

import { StaplesService } from './staples.service.ts'
import { ingredientPreferenceParametersSchema, ingredientStapleSchema, staplePageSchema } from './staple-schema.ts'

import type * as z from 'zod'

import type { IngredientPreferenceParameters, IngredientStaple } from './staple-schema.ts'

@Controller('me')
@ApiTags('stock')
class StaplesController {

  public constructor(private readonly staplesService: StaplesService) {
    // Dependencies are parameter properties.
  }

  @Get('staples')
  @ApiOperation({ operationId: 'listStaples', summary: 'List the staples of the caller, by name' })
  @ApiResponse({ standardSchema: staplePageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: staplePageSchema })
  public async list(@currentPrincipal() principal: SessionPrincipal, @Query({ schema: paginationSchema }) pagination: z.output<typeof paginationSchema>) {
    return this.staplesService.list(principal, pagination)
  }

  @Put('ingredient-preferences/:ingredientId/staple')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'setIngredientStaple',
    summary: 'Make an ingredient a staple of the caller, or no longer. A change older than the stored one is ignored',
  })
  @ApiResponse({ description: 'Applied, or older than the stored change', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async setStaple(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: ingredientPreferenceParametersSchema }) { ingredientId }: IngredientPreferenceParameters,
    @Body({ schema: ingredientStapleSchema }) write: IngredientStaple,
  ) {
    await this.staplesService.setStaple(principal, ingredientId, write)
  }

}

export { StaplesController }
