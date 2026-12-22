import { Body, Controller, Get, HttpStatus, Post, Query, Res, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { createProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { IngredientsService } from './ingredients.service.ts'
import { createIngredientSchema, ingredientPageSchema, ingredientQuerySchema, ingredientSchema } from './ingredient-schema.ts'

import type { FastifyReply } from 'fastify'

import type { CreateIngredient, IngredientQuery } from './ingredient-schema.ts'

const createIngredientProblemSchema = createProblemSchema('CreateIngredientProblem', ['id-conflict'])

@Controller('ingredients')
@ApiTags('ingredients')
class IngredientsController {

  public constructor(private readonly ingredientsService: IngredientsService) {
    // Dependencies are parameter properties.
  }

  // Nest sends a handler's result with the route's fixed status: the reply is sent here to answer 200 to an ingredient not created.
  @Post()
  @ApiOperation({
    operationId: 'createIngredient',
    summary: 'Create an ingredient, visible to every user. Sent again with the same id, or with the name of an ingredient, case and accents ignored, returns that ingredient as it is now',
  })
  @ApiResponse({ description: 'Created', standardSchema: ingredientSchema, status: HttpStatus.CREATED })
  @ApiResponse({ description: 'Already created, or an ingredient with this name', standardSchema: ingredientSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: createIngredientProblemSchema, status: HttpStatus.CONFLICT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async create(
    @currentPrincipal() principal: SessionPrincipal,
    @Body({ schema: createIngredientSchema }) input: CreateIngredient,
    @Res() reply: FastifyReply,
  ) {
    const { created, ingredient } = await this.ingredientsService.create(principal, input)

    await reply.status(created ? HttpStatus.CREATED : HttpStatus.OK).send(ingredientSchema.parse(ingredient))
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
