import { Controller, Get, HttpStatus, Query, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { validationProblemSchema } from '../problems/problem.ts'

import { IngredientsService } from './ingredients.service.ts'
import { ingredientPageSchema, ingredientQuerySchema } from './ingredient-schema.ts'

import type { IngredientQuery } from './ingredient-schema.ts'

@Controller('ingredients')
@ApiTags('ingredients')
class IngredientsController {

  public constructor(private readonly ingredientsService: IngredientsService) {
    // Dependencies are parameter properties.
  }

  @Get()
  @ApiOperation({ operationId: 'listIngredients', summary: 'List the ingredients whose name contains a text, those starting with it first' })
  @ApiResponse({ standardSchema: ingredientPageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: ingredientPageSchema })
  public async list(@Query({ schema: ingredientQuerySchema }) query: IngredientQuery) {
    return this.ingredientsService.search(query)
  }

}

export { IngredientsController }
