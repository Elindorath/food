import { Body, Controller, Get, HttpStatus, Param, Put, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { validationProblemSchema } from '../problems/problem.ts'

import { RecipeRatingsService } from './recipe-ratings.service.ts'
import { recipeRatingParametersSchema, recipeRatingSchema, recipeRatingWriteSchema } from './recipe-rating-schema.ts'

import type { RecipeRatingParameters, RecipeRatingWrite } from './recipe-rating-schema.ts'

const RATING_PATH = 'recipes/:recipeId/rating'
const RECIPE_NOT_FOUND = 'Recipe absent or deleted'

@Controller('me')
@ApiTags('recipes')
class RecipeRatingsController {

  public constructor(private readonly recipeRatingsService: RecipeRatingsService) {
    // Dependencies are parameter properties.
  }

  @Get(RATING_PATH)
  @ApiOperation({ operationId: 'getRecipeRating', summary: 'The average rating of a recipe and the rating of the caller' })
  @ApiResponse({ standardSchema: recipeRatingSchema, status: HttpStatus.OK })
  @ApiResponse({ description: RECIPE_NOT_FOUND, status: HttpStatus.NOT_FOUND })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: recipeRatingSchema })
  public async find(@currentPrincipal() principal: SessionPrincipal, @Param({ schema: recipeRatingParametersSchema }) { recipeId }: RecipeRatingParameters) {
    return this.recipeRatingsService.find(principal, recipeId)
  }

  @Put(RATING_PATH)
  @ApiOperation({
    operationId: 'setRecipeRating',
    summary: 'Rate a recipe, change the rating of the caller or remove it. A change older than the stored one is ignored; returns the rating as it is now',
  })
  @ApiResponse({ description: 'The rating as it is now', standardSchema: recipeRatingSchema, status: HttpStatus.OK })
  @ApiResponse({ description: RECIPE_NOT_FOUND, status: HttpStatus.NOT_FOUND })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: recipeRatingSchema })
  public async set(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: recipeRatingParametersSchema }) { recipeId }: RecipeRatingParameters,
    @Body({ schema: recipeRatingWriteSchema }) write: RecipeRatingWrite,
  ) {
    return this.recipeRatingsService.set(principal, recipeId, write)
  }

}

export { RecipeRatingsController }
