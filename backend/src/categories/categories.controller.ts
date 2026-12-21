import { Controller, Get, HttpStatus, Query, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { paginationSchema } from '../common/zod/pagination-schema.ts'
import { validationProblemSchema } from '../problems/problem.ts'

import { CategoriesService } from './categories.service.ts'
import { categoryPageSchema } from './category-schema.ts'

import type * as z from 'zod'

@Controller('categories')
@ApiTags('categories')
class CategoriesController {

  public constructor(private readonly categoriesService: CategoriesService) {
    // Dependencies are parameter properties.
  }

  @Get()
  @ApiOperation({ operationId: 'listCategories', summary: 'List the categories, by label' })
  @ApiResponse({ standardSchema: categoryPageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: categoryPageSchema })
  public async list(@Query({ schema: paginationSchema }) pagination: z.output<typeof paginationSchema>) {
    return this.categoriesService.list(pagination)
  }

}

export { CategoriesController }
