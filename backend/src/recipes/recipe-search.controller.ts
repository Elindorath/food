import { Controller, Get, HttpStatus, Query, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { validationProblemSchema } from '../problems/problem.ts'

import { RecipeSearchService } from './recipe-search.service.ts'
import { recipeSearchPageSchema, recipeSearchQuerySchema } from './recipe-search-schema.ts'

import type { RecipeSearchQuery } from './recipe-search-schema.ts'

@Controller('recipes')
@ApiTags('recipes')
class RecipeSearchController {

  public constructor(private readonly recipeSearchService: RecipeSearchService) {
    // Dependencies are parameter properties.
  }

  @Get()
  @ApiOperation({ operationId: 'searchRecipes', summary: 'Search the recipes whose title resembles a text or whose title or description contains it, and that have one of the given ingredients' })
  @ApiResponse({ standardSchema: recipeSearchPageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: recipeSearchPageSchema })
  public async search(
    @currentPrincipal() principal: SessionPrincipal,
    @Query({ schema: recipeSearchQuerySchema }) query: RecipeSearchQuery,
  ) {
    return this.recipeSearchService.search(principal, query)
  }

}

export { RecipeSearchController }
