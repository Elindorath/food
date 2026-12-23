import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, Res, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { createProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { MealPlanService } from './meal-plan.service.ts'
import {
  createMealPlanEntrySchema,
  mealPlanEntryPageSchema,
  mealPlanEntryParametersSchema,
  mealPlanEntryPatchSchema,
  mealPlanEntrySchema,
  mealPlanQuerySchema,
} from './meal-plan-schema.ts'

import type { FastifyReply } from 'fastify'

import type { CreateMealPlanEntry, MealPlanEntryParameters, MealPlanEntryPatch, MealPlanQuery } from './meal-plan-schema.ts'

const createMealPlanEntryProblemSchema = createProblemSchema('CreateMealPlanEntryProblem', ['id-conflict'])

@Controller('me/meal-plan-entries')
@ApiTags('meal-plan')
class MealPlanController {

  public constructor(private readonly mealPlanService: MealPlanService) {
    // Dependencies are parameter properties.
  }

  // Nest sends a handler's result with the route's fixed status: the reply is sent here to answer 200 to a replay.
  @Post()
  @ApiOperation({
    operationId: 'createMealPlanEntry',
    summary: 'Plan a recipe for a meal. Sent again with the same id, returns the meal as it is now',
  })
  @ApiResponse({ description: 'Created', standardSchema: mealPlanEntrySchema, status: HttpStatus.CREATED })
  @ApiResponse({ description: 'Already created by the caller', standardSchema: mealPlanEntrySchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: createMealPlanEntryProblemSchema, status: HttpStatus.CONFLICT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async create(
    @currentPrincipal() principal: SessionPrincipal,
    @Body({ schema: createMealPlanEntrySchema }) input: CreateMealPlanEntry,
    @Res() reply: FastifyReply,
  ) {
    const { created, entry } = await this.mealPlanService.create(principal, input)

    await reply.status(created ? HttpStatus.CREATED : HttpStatus.OK).send(mealPlanEntrySchema.parse(entry))
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'deleteMealPlanEntry', summary: 'Remove a planned meal of the caller. Sent again, succeeds' })
  @ApiResponse({ description: 'Removed', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async delete(@currentPrincipal() principal: SessionPrincipal, @Param({ schema: mealPlanEntryParametersSchema }) { id }: MealPlanEntryParameters) {
    await this.mealPlanService.delete(principal, id)
  }

  @Get()
  @ApiOperation({ operationId: 'listMealPlanEntries', summary: 'List the planned meals of the caller between two dates, of one recipe when asked, in the order of their days and slots' })
  @ApiResponse({ standardSchema: mealPlanEntryPageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: mealPlanEntryPageSchema })
  public async list(@currentPrincipal() principal: SessionPrincipal, @Query({ schema: mealPlanQuerySchema }) query: MealPlanQuery) {
    return this.mealPlanService.list(principal, query)
  }

  @Patch(':id')
  @ApiOperation({
    operationId: 'updateMealPlanEntry',
    summary: 'Move a planned meal of the caller or change its servings. A change older than the stored one is ignored; returns the meal as it is now',
  })
  @ApiResponse({ description: 'The meal as it is now', standardSchema: mealPlanEntrySchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: mealPlanEntrySchema })
  public async update(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: mealPlanEntryParametersSchema }) { id }: MealPlanEntryParameters,
    @Body({ schema: mealPlanEntryPatchSchema }) patch: MealPlanEntryPatch,
  ) {
    return this.mealPlanService.update(principal, id, patch)
  }

}

export { MealPlanController }
