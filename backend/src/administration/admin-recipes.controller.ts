import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Query, Res, SerializeOptions, UseGuards } from '@nestjs/common'
import { ApiConsumes, ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { toEtag } from '../concurrency/etag.ts'
import { ifMatch } from '../concurrency/if-match.decorator.ts'
import { validationProblemSchema } from '../problems/problem.ts'
import { RecipesService } from '../recipes/recipes.service.ts'
import { allowAdministrator } from '../recipes/recipe-policy.ts'
import { recipePatchSchema, recipeSchema } from '../recipes/recipe-schema.ts'
import type { RecipePatch } from '../recipes/recipe-schema.ts'

import { administratorProblemSchema } from './administration-problem.ts'
import { AdministratorGuard } from './administrator.guard.ts'
import { adminParametersSchema } from './admin-parameters-schema.ts'
import { AdminRecipesService } from './admin-recipes.service.ts'
import { adminRecipePageSchema, adminRecipeQuerySchema } from './admin-recipe-schema.ts'

import type { FastifyReply } from 'fastify'

import type { AdminParameters } from './admin-parameters-schema.ts'
import type { AdminRecipeQuery } from './admin-recipe-schema.ts'

const etagHeader = { ETag: { description: 'Version of the recipe, for `If-Match`.', schema: { type: 'string' } } } as const

// `GET /recipes/{id}` gives a recipe to any session, an administrator included.
@Controller('admin/recipes')
@UseGuards(AdministratorGuard)
@ApiResponse({ standardSchema: administratorProblemSchema, status: HttpStatus.FORBIDDEN })
@ApiTags('admin')
class AdminRecipesController {

  public constructor(private readonly adminRecipesService: AdminRecipesService, private readonly recipesService: RecipesService) {
    // Dependencies are parameter properties.
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'deleteAnyRecipe', summary: 'Delete a recipe, whoever wrote it. Sent again, succeeds' })
  @ApiResponse({ description: 'Deleted', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async delete(@currentPrincipal() principal: SessionPrincipal, @Param({ schema: adminParametersSchema }) { id }: AdminParameters) {
    await this.recipesService.delete(principal, id, allowAdministrator)
  }

  @Get()
  @ApiOperation({ operationId: 'listAdminRecipes', summary: 'List the recipes with their author, newest first' })
  @ApiResponse({ standardSchema: adminRecipePageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: adminRecipePageSchema })
  public async list(@Query({ schema: adminRecipeQuerySchema }) query: AdminRecipeQuery) {
    return this.adminRecipesService.search(query)
  }

  // eslint-disable-next-line @typescript-eslint/max-params -- Nest passes each part of the request as its own parameter.
  @Patch(':id')
  @ApiConsumes('application/merge-patch+json')
  @ApiHeader({ name: 'If-Match', description: 'ETag of the version read.', required: true, schema: { type: 'string' } })
  @ApiOperation({ operationId: 'updateAnyRecipe', summary: 'Change a recipe, whoever wrote it, as of the version read' })
  @ApiResponse({ description: 'The recipe as it is now', headers: etagHeader, standardSchema: recipeSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: recipeSchema })
  public async update(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: adminParametersSchema }) { id }: AdminParameters,
    @Body({ schema: recipePatchSchema }) patch: RecipePatch,
    @ifMatch() versions: number[],
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { recipe, version } = await this.recipesService.update(principal, { id, patch, versions }, allowAdministrator)

    reply.header('ETag', toEtag(version))

    return recipe
  }

}

export { AdminRecipesController }
