import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Query, Res, SerializeOptions, UseGuards } from '@nestjs/common'
import { ApiConsumes, ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { toEtag } from '../concurrency/etag.ts'
import { ifMatch } from '../concurrency/if-match.decorator.ts'
import { createProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { administratorProblemSchema } from './administration-problem.ts'
import { AdministratorGuard } from './administrator.guard.ts'
import { AdminIngredientsService } from './admin-ingredients.service.ts'
import { adminIngredientPageSchema, adminIngredientPatchSchema, adminIngredientQuerySchema, adminIngredientSchema } from './admin-ingredient-schema.ts'
import { adminParametersSchema } from './admin-parameters-schema.ts'

import type { FastifyReply } from 'fastify'

import type { AdminIngredientPatch, AdminIngredientQuery } from './admin-ingredient-schema.ts'
import type { AdminParameters } from './admin-parameters-schema.ts'

const ingredientInUseProblemSchema = createProblemSchema('IngredientInUseProblem', ['ingredient-in-use'])
const ingredientNameProblemSchema = createProblemSchema('IngredientNameProblem', ['ingredient-name-taken'])

const etagHeader = { ETag: { description: 'Version of the ingredient, for `If-Match`.', schema: { type: 'string' } } } as const

@Controller('admin/ingredients')
@UseGuards(AdministratorGuard)
@ApiResponse({ standardSchema: administratorProblemSchema, status: HttpStatus.FORBIDDEN })
@ApiTags('admin')
class AdminIngredientsController {

  public constructor(private readonly adminIngredientsService: AdminIngredientsService) {
    // Dependencies are parameter properties.
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'deleteIngredient', summary: 'Delete an ingredient that no recipe, stock or shopping list has' })
  @ApiResponse({ description: 'Deleted', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: ingredientInUseProblemSchema, status: HttpStatus.CONFLICT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async delete(@currentPrincipal() principal: SessionPrincipal, @Param({ schema: adminParametersSchema }) { id }: AdminParameters) {
    await this.adminIngredientsService.delete(principal, id)
  }

  @Get(':id')
  @ApiOperation({ operationId: 'getAdminIngredient', summary: 'Get an ingredient with its nutrition values, diet and allergens' })
  @ApiResponse({ description: 'The ingredient', headers: etagHeader, standardSchema: adminIngredientSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: adminIngredientSchema })
  public async get(@Param({ schema: adminParametersSchema }) { id }: AdminParameters, @Res({ passthrough: true }) reply: FastifyReply) {
    const { ingredient, version } = await this.adminIngredientsService.find(id)

    reply.header('ETag', toEtag(version))

    return ingredient
  }

  @Get()
  @ApiOperation({ operationId: 'listAdminIngredients', summary: 'List the ingredients whose name contains a text, those starting with it first' })
  @ApiResponse({ standardSchema: adminIngredientPageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: adminIngredientPageSchema })
  public async list(@Query({ schema: adminIngredientQuerySchema }) query: AdminIngredientQuery) {
    return this.adminIngredientsService.search(query)
  }

  // eslint-disable-next-line @typescript-eslint/max-params -- Nest passes each part of the request as its own parameter.
  @Patch(':id')
  @ApiConsumes('application/merge-patch+json')
  @ApiHeader({ name: 'If-Match', description: 'ETag of the version read.', required: true, schema: { type: 'string' } })
  @ApiOperation({ operationId: 'updateIngredient', summary: 'Correct an ingredient, as of the version read. The imports then leave it as it is' })
  @ApiResponse({ description: 'The ingredient as it is now', headers: etagHeader, standardSchema: adminIngredientSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: ingredientNameProblemSchema, status: HttpStatus.CONFLICT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: adminIngredientSchema })
  public async update(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: adminParametersSchema }) { id }: AdminParameters,
    @Body({ schema: adminIngredientPatchSchema }) patch: AdminIngredientPatch,
    @ifMatch() versions: number[],
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { ingredient, version } = await this.adminIngredientsService.update(principal, { id, patch, versions })

    reply.header('ETag', toEtag(version))

    return ingredient
  }

}

export { AdminIngredientsController }
