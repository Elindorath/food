import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put, Query, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { validationProblemSchema } from '../problems/problem.ts'

import { ShoppingListService } from './shopping-list.service.ts'
import {
  shoppingItemAddedSchema,
  shoppingItemCheckedSchema,
  shoppingItemParametersSchema,
  shoppingItemRemovedSchema,
  shoppingListQuerySchema,
  shoppingListSchema,
  shoppingPutAwaySchema,
  shoppingRecipeNeedsSchema,
} from './shopping-list-schema.ts'

import type {
  ShoppingItemAdded,
  ShoppingItemChecked,
  ShoppingItemParameters,
  ShoppingItemRemoved,
  ShoppingListQuery,
  ShoppingPutAway,
  ShoppingRecipeNeeds,
} from './shopping-list-schema.ts'

const APPLIED_OR_IGNORED = 'Applied, or ignored as older'

// The writes answer 204: the item as it is now depends on the period of the list, which the app reads again.
@Controller('me')
@ApiTags('shopping')
class ShoppingListController {

  public constructor(private readonly shoppingListService: ShoppingListService) {
    // Dependencies are parameter properties.
  }

  @Get('shopping-list')
  @ApiOperation({
    operationId: 'getShoppingList',
    summary: 'Compute the shopping list of the caller: the ingredients of the meals planned between two dates, and those added by hand',
  })
  @ApiResponse({ standardSchema: shoppingListSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: shoppingListSchema })
  public async list(@currentPrincipal() principal: SessionPrincipal, @Query({ schema: shoppingListQuerySchema }) query: ShoppingListQuery) {
    return this.shoppingListService.list(principal, query)
  }

  @Post('shopping-list/put-away')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'putAwayShopping',
    summary: 'Store checked items as new batches of the stock, as the app showed them. A batch sent again is left as it is',
  })
  @ApiResponse({ description: 'Stored', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async putAway(@currentPrincipal() principal: SessionPrincipal, @Body({ schema: shoppingPutAwaySchema }) body: ShoppingPutAway) {
    await this.shoppingListService.putAway(principal, body)
  }

  @Put('shopping-items/:ingredientId/added')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'setShoppingItemAdded',
    summary: 'Add an ingredient by hand, or change its quantity. A change older than the stored one is ignored',
  })
  @ApiResponse({ description: APPLIED_OR_IGNORED, status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async setAdded(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: shoppingItemParametersSchema }) { ingredientId }: ShoppingItemParameters,
    @Body({ schema: shoppingItemAddedSchema }) body: ShoppingItemAdded,
  ) {
    await this.shoppingListService.setAdded(principal, ingredientId, body)
  }

  @Put('shopping-items/:ingredientId/checked')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'setShoppingItemChecked',
    summary: 'Check or uncheck the needs of an ingredient as the app showed them. A change older than the stored one is ignored',
  })
  @ApiResponse({ description: APPLIED_OR_IGNORED, status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async setChecked(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: shoppingItemParametersSchema }) { ingredientId }: ShoppingItemParameters,
    @Body({ schema: shoppingItemCheckedSchema }) { checked, ...body }: ShoppingItemChecked,
  ) {
    await this.shoppingListService.setChecked(principal, ingredientId, { ...body, isSet: checked })
  }

  @Put('shopping-list/recipe-needs')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'setShoppingRecipeNeeds',
    summary: 'Add to buy what a recipe misses, or its new quantity. A change older than the stored one is ignored',
  })
  @ApiResponse({ description: APPLIED_OR_IGNORED, status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async setRecipeNeeds(@currentPrincipal() principal: SessionPrincipal, @Body({ schema: shoppingRecipeNeedsSchema }) body: ShoppingRecipeNeeds) {
    await this.shoppingListService.setRecipeNeeds(principal, body)
  }

  @Put('shopping-items/:ingredientId/removed')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'setShoppingItemRemoved',
    summary: 'Remove the needs of an ingredient as the app showed them, or bring them back. A change older than the stored one is ignored',
  })
  @ApiResponse({ description: APPLIED_OR_IGNORED, status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async setRemoved(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: shoppingItemParametersSchema }) { ingredientId }: ShoppingItemParameters,
    @Body({ schema: shoppingItemRemovedSchema }) { removed, ...body }: ShoppingItemRemoved,
  ) {
    await this.shoppingListService.setRemoved(principal, ingredientId, { ...body, isSet: removed })
  }

}

export { ShoppingListController }
