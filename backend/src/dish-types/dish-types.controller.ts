import { Controller, Get, HttpStatus, Query, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { paginationSchema } from '../common/zod/pagination-schema.ts'
import { validationProblemSchema } from '../problems/problem.ts'

import { DishTypesService } from './dish-types.service.ts'
import { dishTypePageSchema } from './dish-type-schema.ts'

import type * as z from 'zod'

const RESOURCE = 'dish-types'

@Controller(RESOURCE)
@ApiTags(RESOURCE)
class DishTypesController {

  public constructor(private readonly dishTypesService: DishTypesService) {
    // Dependencies are parameter properties.
  }

  @Get()
  @ApiOperation({ operationId: 'listDishTypes', summary: 'List the dish types, by rank' })
  @ApiResponse({ standardSchema: dishTypePageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: dishTypePageSchema })
  public async list(@Query({ schema: paginationSchema }) pagination: z.output<typeof paginationSchema>) {
    return this.dishTypesService.list(pagination)
  }

}

export { DishTypesController }
