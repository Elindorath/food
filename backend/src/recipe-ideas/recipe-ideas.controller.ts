import { Controller, Get, HttpStatus, Query, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { validationProblemSchema } from '../problems/problem.ts'

import { RecipeIdeasService } from './recipe-ideas.service.ts'
import { recipeIdeaQuerySchema, recipeIdeasSchema } from './recipe-idea-schema.ts'

import type { RecipeIdeaQuery } from './recipe-idea-schema.ts'

@Controller('me/recipe-ideas')
@ApiTags('recipes')
class RecipeIdeasController {

  public constructor(private readonly recipeIdeasService: RecipeIdeasService) {
    // Dependencies are parameter properties.
  }

  @Get()
  @ApiOperation({
    operationId: 'listRecipeIdeas',
    summary: 'Recipes to cook next, from the stock of the caller: those neither cooked nor planned recently, nor planned ahead',
  })
  @ApiResponse({ standardSchema: recipeIdeasSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: recipeIdeasSchema })
  public async list(@currentPrincipal() principal: SessionPrincipal, @Query({ schema: recipeIdeaQuerySchema }) query: RecipeIdeaQuery) {
    return this.recipeIdeasService.list(principal, query)
  }

}

export { RecipeIdeasController }
