import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Res, SerializeOptions } from '@nestjs/common'
import { ApiConsumes, ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { toEtag } from '../concurrency/etag.ts'
import { ifMatch } from '../concurrency/if-match.decorator.ts'
import { createProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { RecipesService } from './recipes.service.ts'
import { createRecipeSchema, recipeParametersSchema, recipePatchSchema, recipeSchema } from './recipe-schema.ts'

import type { FastifyReply } from 'fastify'

import type { CreateRecipe, RecipeParameters, RecipePatch } from './recipe-schema.ts'

const createRecipeProblemSchema = createProblemSchema('CreateRecipeProblem', ['id-conflict'])
const recipeAuthorProblemSchema = createProblemSchema('RecipeAuthorProblem', ['recipe-author-required'])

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
      .header('ETag', toEtag(version))
      .send(recipeSchema.parse(recipe))
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'deleteRecipe', summary: 'Delete a recipe of the caller. Sent again, succeeds' })
  @ApiResponse({ description: 'Deleted', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: recipeAuthorProblemSchema, status: HttpStatus.FORBIDDEN })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async delete(@currentPrincipal() principal: SessionPrincipal, @Param({ schema: recipeParametersSchema }) { id }: RecipeParameters) {
    await this.recipesService.delete(principal, id)
  }

  @Get(':id')
  @ApiOperation({ operationId: 'getRecipe', summary: 'Get a recipe, whoever wrote it' })
  @ApiResponse({ description: 'The recipe', headers: etagHeader, standardSchema: recipeSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: recipeSchema })
  public async get(@Param({ schema: recipeParametersSchema }) { id }: RecipeParameters, @Res({ passthrough: true }) reply: FastifyReply) {
    const { recipe, version } = await this.recipesService.find(id)

    reply.header('ETag', toEtag(version))

    return recipe
  }

  // eslint-disable-next-line @typescript-eslint/max-params -- Nest passes each part of the request as its own parameter.
  @Patch(':id')
  @ApiConsumes('application/merge-patch+json')
  @ApiHeader({ name: 'If-Match', description: 'ETag of the version read.', required: true, schema: { type: 'string' } })
  @ApiOperation({
    operationId: 'updateRecipe',
    summary: 'Change a recipe of the caller, as of the version it read. A patch that changes nothing returns the recipe as it is',
  })
  @ApiResponse({ description: 'The recipe as it is now', headers: etagHeader, standardSchema: recipeSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: recipeAuthorProblemSchema, status: HttpStatus.FORBIDDEN })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: recipeSchema })
  public async update(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: recipeParametersSchema }) { id }: RecipeParameters,
    @Body({ schema: recipePatchSchema }) patch: RecipePatch,
    @ifMatch() versions: number[],
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { recipe, version } = await this.recipesService.update(principal, { id, patch, versions })

    reply.header('ETag', toEtag(version))

    return recipe
  }

}

export { RecipesController }
