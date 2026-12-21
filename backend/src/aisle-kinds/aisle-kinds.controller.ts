import { Controller, Get, HttpStatus, Query, SerializeOptions } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { paginationSchema } from '../common/zod/pagination-schema.ts'
import { validationProblemSchema } from '../problems/problem.ts'

import { AisleKindsService } from './aisle-kinds.service.ts'
import { aisleKindPageSchema } from './aisle-kind-schema.ts'

import type * as z from 'zod'

const RESOURCE = 'aisle-kinds'

@Controller(RESOURCE)
@ApiTags(RESOURCE)
class AisleKindsController {

  public constructor(private readonly aisleKindsService: AisleKindsService) {
    // Dependencies are parameter properties.
  }

  @Get()
  @ApiOperation({ operationId: 'listAisleKinds', summary: 'List the aisle kinds, in the order of the shopping list' })
  @ApiResponse({ standardSchema: aisleKindPageSchema, status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @SerializeOptions({ schema: aisleKindPageSchema })
  public async list(@Query({ schema: paginationSchema }) pagination: z.output<typeof paginationSchema>) {
    return this.aisleKindsService.list(pagination)
  }

}

export { AisleKindsController }
