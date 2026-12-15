import { Body, Controller, Get, HttpStatus, Param, Post, Res, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { createProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { RecipesService } from './recipes.service.ts'
import { createRecipeSchema, recipeParametersSchema, recipeSchema } from './recipe-schema.ts'

import type { FastifyReply } from 'fastify'

import type { CreateRecipe, RecipeParameters } from './recipe-schema.ts'

const createRecipeProblemSchema = createProblemSchema('CreateRecipeProblem', ['id-conflict'])

const etagHeader = { ETag: { description: 'Version of the recipe, for `If-Match`.', schema: { type: 'string' } } } as const

@Controller('recipes')
@ApiTags('recipes')
class RecipesController {

  public constructor(private readonly recipesService: RecipesService) {
    // Dependencies are parameter properties.
  }

  // Nest sends a handler's result with the route's fixed status: the reply is sent here to answer 200 to a replay.
  @Post()
  @ApiOperation({
    operationId: 'createRecipe',
    summary: 'Create a recipe. Sent again with the same id, returns the recipe as it is now',
  })
  @ApiResponse({ description: 'Created', headers: etagHeader, standardSchema: recipeSchema, status: HttpStatus.CREATED })
  @ApiResponse({ description: 'Already created by the caller', headers: etagHeader, standardSchema: recipeSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: createRecipeProblemSchema, status: HttpStatus.CONFLICT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async create(
    @currentPrincipal() principal: SessionPrincipal,
    @Body({ schema: createRecipeSchema }) input: CreateRecipe,
    @Res() reply: FastifyReply,
  ) {
    const { created, recipe, version } = await this.recipesService.create(principal, input)

    await reply
      .status(created ? HttpStatus.CREATED : HttpStatus.OK)
      .header('ETag', `"${version}"`)
      .send(recipeSchema.parse(recipe))
  }

  @Get(':id')
  @ApiOperation({ operationId: 'getRecipe', summary: 'Get a recipe, whoever wrote it' })
  @ApiResponse({ description: 'The recipe', headers: etagHeader, standardSchema: recipeSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: recipeSchema })
  public async get(@Param({ schema: recipeParametersSchema }) { id }: RecipeParameters, @Res({ passthrough: true }) reply: FastifyReply) {
    const { recipe, version } = await this.recipesService.find(id)

    reply.header('ETag', `"${version}"`)

    return recipe
  }

}

export { RecipesController }
