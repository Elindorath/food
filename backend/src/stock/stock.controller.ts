import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, Res, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { paginationSchema } from '../common/zod/pagination-schema.ts'
import { createProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { StockService } from './stock.service.ts'
import { createStockItemSchema, stockItemPageSchema, stockItemParametersSchema, stockItemPatchSchema, stockItemSchema } from './stock-item-schema.ts'

import type { FastifyReply } from 'fastify'
import type * as z from 'zod'

import type { CreateStockItem, StockItemParameters, StockItemPatch } from './stock-item-schema.ts'

const createStockItemProblemSchema = createProblemSchema('CreateStockItemProblem', ['id-conflict'])

@Controller('me/stock-items')
@ApiTags('stock')
class StockController {

  public constructor(private readonly stockService: StockService) {
    // Dependencies are parameter properties.
  }

  // Nest sends a handler's result with the route's fixed status: the reply is sent here to answer 200 to a replay.
  @Post()
  @ApiOperation({ operationId: 'createStockItem', summary: 'Add a batch to the stock. Sent again with the same id, returns the batch as it is now' })
  @ApiResponse({ description: 'Created', standardSchema: stockItemSchema, status: HttpStatus.CREATED })
  @ApiResponse({ description: 'Already created by the caller', standardSchema: stockItemSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: createStockItemProblemSchema, status: HttpStatus.CONFLICT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async create(
    @currentPrincipal() principal: SessionPrincipal,
    @Body({ schema: createStockItemSchema }) input: CreateStockItem,
    @Res() reply: FastifyReply,
  ) {
    const { created, item } = await this.stockService.create(principal, input)

    await reply.status(created ? HttpStatus.CREATED : HttpStatus.OK).send(stockItemSchema.parse(item))
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: 'deleteStockItem', summary: 'Remove a batch of the caller from the stock. Sent again, succeeds' })
  @ApiResponse({ description: 'Removed', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async delete(@currentPrincipal() principal: SessionPrincipal, @Param({ schema: stockItemParametersSchema }) { id }: StockItemParameters) {
    await this.stockService.delete(principal, id)
  }

  @Get()
  @ApiOperation({ operationId: 'listStockItems', summary: 'List the stock of the caller, by location, then ingredient name' })
  @ApiResponse({ standardSchema: stockItemPageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: stockItemPageSchema })
  public async list(@currentPrincipal() principal: SessionPrincipal, @Query({ schema: paginationSchema }) pagination: z.output<typeof paginationSchema>) {
    return this.stockService.list(principal, pagination)
  }

  @Patch(':id')
  @ApiOperation({
    operationId: 'updateStockItem',
    summary: 'Count a batch of the caller, move it or change its best-before date. A change older than the stored one is ignored; returns the batch as it is now',
  })
  @ApiResponse({ description: 'The batch as it is now', standardSchema: stockItemSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: stockItemSchema })
  public async update(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: stockItemParametersSchema }) { id }: StockItemParameters,
    @Body({ schema: stockItemPatchSchema }) patch: StockItemPatch,
  ) {
    return this.stockService.update(principal, id, patch)
  }

}

export { StockController }
