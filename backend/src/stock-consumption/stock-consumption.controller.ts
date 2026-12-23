import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query, Res, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { createProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { StockConsumptionService } from './stock-consumption.service.ts'
import {
  createStockConsumptionSchema,
  recipeStockParametersSchema,
  recipeStockQuerySchema,
  recipeStockSchema,
  stockConsumptionParametersSchema,
  stockConsumptionSchema,
} from './stock-consumption-schema.ts'

import type { FastifyReply } from 'fastify'

import type { CreateStockConsumption, RecipeStockParameters, RecipeStockQuery, StockConsumptionParameters } from './stock-consumption-schema.ts'

const createStockConsumptionProblemSchema = createProblemSchema('CreateStockConsumptionProblem', ['id-conflict'])

@Controller('me')
@ApiTags('stock')
class StockConsumptionController {

  public constructor(private readonly stockConsumptionService: StockConsumptionService) {
    // Dependencies are parameter properties.
  }

  @Delete('stock-consumptions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'cancelStockConsumption', summary: 'Undo a consumption of the caller: what it took is back in the stock. Sent again, succeeds' })
  @ApiResponse({ description: 'Undone', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async cancel(@currentPrincipal() principal: SessionPrincipal, @Param({ schema: stockConsumptionParametersSchema }) { id }: StockConsumptionParameters) {
    await this.stockConsumptionService.cancel(principal, id)
  }

  // Nest sends a handler's result with the route's fixed status: the reply is sent here to answer 200 to a replay.
  @Post('stock-consumptions')
  @ApiOperation({
    operationId: 'createStockConsumption',
    summary: 'Take the ingredients of a cooked recipe from the stock, each up to what is left. Sent again with the same id, returns the consumption',
  })
  @ApiResponse({ description: 'Created', standardSchema: stockConsumptionSchema, status: HttpStatus.CREATED })
  @ApiResponse({ description: 'Already created by the caller', standardSchema: stockConsumptionSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: createStockConsumptionProblemSchema, status: HttpStatus.CONFLICT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async create(
    @currentPrincipal() principal: SessionPrincipal,
    @Body({ schema: createStockConsumptionSchema }) input: CreateStockConsumption,
    @Res() reply: FastifyReply,
  ) {
    const { consumption, created } = await this.stockConsumptionService.create(principal, input)

    await reply.status(created ? HttpStatus.CREATED : HttpStatus.OK).send(stockConsumptionSchema.parse(consumption))
  }

  @Get('recipe-stock/:recipeId')
  @ApiOperation({ operationId: 'getRecipeStock', summary: 'The ingredients of a recipe for the servings, with what the stock of the caller holds and lacks of each, and what cooking it takes' })
  @ApiResponse({ standardSchema: recipeStockSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: recipeStockSchema })
  public async recipeStock(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: recipeStockParametersSchema }) { recipeId }: RecipeStockParameters,
    @Query({ schema: recipeStockQuerySchema }) { servings }: RecipeStockQuery,
  ) {
    return this.stockConsumptionService.recipeStock(principal, recipeId, servings)
  }

}

export { StockConsumptionController }
