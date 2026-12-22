import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Res, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { createProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { CookingSessionsService } from './cooking-sessions.service.ts'
import {
  cookingProgressSchema,
  cookingSessionFinishSchema,
  cookingSessionParametersSchema,
  cookingSessionSchema,
  createCookingSessionSchema,
  recipeCookingSessionParametersSchema,
} from './cooking-session-schema.ts'

import type { FastifyReply } from 'fastify'

import type {
  CookingProgress,
  CookingSessionFinish,
  CookingSessionParameters,
  CreateCookingSession,
  RecipeCookingSessionParameters,
} from './cooking-session-schema.ts'

const createCookingSessionProblemSchema = createProblemSchema('CreateCookingSessionProblem', ['id-conflict'])

const AS_IT_IS_NOW = 'The session as it is now'

@Controller('me')
@ApiTags('cooking')
class CookingSessionsController {

  public constructor(private readonly cookingSessionsService: CookingSessionsService) {
    // Dependencies are parameter properties.
  }

  @Delete('cooking-sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'abandonCookingSession', summary: 'Abandon a cooking session of the caller: its checks are not resumed. Sent again, succeeds' })
  @ApiResponse({ description: 'Abandoned', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async abandon(@currentPrincipal() principal: SessionPrincipal, @Param({ schema: cookingSessionParametersSchema }) { id }: CookingSessionParameters) {
    await this.cookingSessionsService.abandon(principal, id)
  }

  // Nest sends a handler's result with the route's fixed status: the reply is sent here to answer 200 to a replay.
  @Post('cooking-sessions')
  @ApiOperation({
    operationId: 'createCookingSession',
    summary: 'Start cooking the current version of a recipe. Sent again with the same id, returns the session as it is now',
  })
  @ApiResponse({ description: 'Created', standardSchema: cookingSessionSchema, status: HttpStatus.CREATED })
  @ApiResponse({ description: 'Already created by the caller', standardSchema: cookingSessionSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: createCookingSessionProblemSchema, status: HttpStatus.CONFLICT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async create(
    @currentPrincipal() principal: SessionPrincipal,
    @Body({ schema: createCookingSessionSchema }) input: CreateCookingSession,
    @Res() reply: FastifyReply,
  ) {
    const { created, session } = await this.cookingSessionsService.create(principal, input)

    await reply.status(created ? HttpStatus.CREATED : HttpStatus.OK).send(cookingSessionSchema.parse(session))
  }

  @Get('recipes/:recipeId/cooking-session')
  @ApiOperation({ operationId: 'getRecipeCookingSession', summary: 'The latest cooking session of the caller in progress for a recipe' })
  @ApiResponse({ standardSchema: cookingSessionSchema, status: HttpStatus.OK })
  @ApiResponse({ description: 'No session in progress', status: HttpStatus.NOT_FOUND })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: cookingSessionSchema })
  public async findInProgress(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: recipeCookingSessionParametersSchema }) { recipeId }: RecipeCookingSessionParameters,
  ) {
    return this.cookingSessionsService.findInProgress(principal, recipeId)
  }

  @Put('cooking-sessions/:id/finished')
  @ApiOperation({ operationId: 'finishCookingSession', summary: 'Finish a cooking session of the caller in progress. Returns the session as it is now' })
  @ApiResponse({ description: AS_IT_IS_NOW, standardSchema: cookingSessionSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: cookingSessionSchema })
  public async finish(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: cookingSessionParametersSchema }) { id }: CookingSessionParameters,
    @Body({ schema: cookingSessionFinishSchema }) { changedAt }: CookingSessionFinish,
  ) {
    return this.cookingSessionsService.finish(principal, id, changedAt)
  }

  @Put('cooking-sessions/:id/progress')
  @ApiOperation({
    operationId: 'setCookingProgress',
    summary: 'Set the checks of a cooking session of the caller. Checks older than the stored ones, made for another version of the recipe or sent to an ended session are ignored; returns the session as it is now',
  })
  @ApiResponse({ description: AS_IT_IS_NOW, standardSchema: cookingSessionSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: cookingSessionSchema })
  public async setProgress(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: cookingSessionParametersSchema }) { id }: CookingSessionParameters,
    @Body({ schema: cookingProgressSchema }) progress: CookingProgress,
  ) {
    return this.cookingSessionsService.setProgress(principal, id, progress)
  }

}

export { CookingSessionsController }
